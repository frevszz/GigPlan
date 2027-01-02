import type { Part } from "@google/genai";
import type {
  AgentRun,
  AgentStep,
  ChatMessage,
  ChatThread,
  FreeSlotsResult,
  Job,
  PendingAction,
  PriceEstimateResult,
  Profile,
} from "@/types";
import {
  analyzeBrief,
  type BriefContext,
  collectBriefContext,
  extractPhone,
  needsBriefFirst,
  REVISION_PREFIX,
} from "@/lib/agent/brief";
import {
  buildHistoryContents,
  redactForModel,
  toPlainText,
  wrapUntrustedBrief,
} from "@/lib/agent/guardrails";
import { buildSystemPrompt } from "@/lib/agent/prompts";
import { enforceAgentRateLimit } from "@/lib/agent/rateLimit";
import {
  appHelpReply,
  classifyMessage,
  OUT_OF_SCOPE_MARKER,
  OUT_OF_SCOPE_REPLY,
  withoutRefused,
} from "@/lib/agent/scope";
import { executeRegisteredTool } from "@/lib/agent/tools/registry";
import { generateAgentTurn } from "@/lib/llm/gemini";
import { evaluateDeadline } from "@/lib/scheduling/deadline";
import type { GigPlanStore } from "@/lib/store/types";
import { getServerEnv, isGeminiConfigured } from "@/lib/utils/env";
import {
  addDaysToYmd,
  DEFAULT_TIMEZONE,
  formatDateYmdInZone,
} from "@/lib/utils/time";

export interface RunAgentParams {
  store: GigPlanStore;
  input: string;
  jobId?: string | null;
  threadId?: string | null;
  feedback?: string;
}

export interface RunAgentOutcome {
  run: AgentRun;
  thread: ChatThread;
  user_message: ChatMessage;
  assistant_message: ChatMessage;
  steps: AgentStep[];
  pending_actions: PendingAction[];
  engine: "gemini" | "local_deterministic";
}

function formatRp(n: number): string {
  return `Rp${Math.round(n).toLocaleString("id-ID")}`;
}

type ToolOutcome =
  | { ok: true; result: unknown; step: AgentStep }
  | { ok: false; error: unknown; message: string; step: AgentStep };

interface ToolCallParams {
  store: GigPlanStore;
  runId: string;
  stepNum: number;
  name: string;
  args: Record<string, unknown>;
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : { value };
}

async function tryAndLogTool(params: ToolCallParams): Promise<ToolOutcome> {
  const { store, runId, stepNum, name, args } = params;
  const logEntry = {
    run_id: runId,
    nomor: stepNum,
    nama_alat: name,
    argumen: redactForModel(args),
  };

  let result: unknown;
  try {
    result = await executeRegisteredTool(name, args, {
      userId: store.userId,
      runId,
      store,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Alat gagal dijalankan.";
    const step = await store.createAgentStep({
      ...logEntry,
      hasil: { error: message },
      status: "gagal",
    });
    return { ok: false, error, message, step };
  }

  const step = await store.createAgentStep({
    ...logEntry,
    hasil: redactForModel(toRecord(result)),
    status: "berhasil",
  });
  return { ok: true, result, step };
}

async function callAndLogTool(
  params: ToolCallParams,
): Promise<{ result: unknown; step: AgentStep }> {
  const outcome = await tryAndLogTool(params);
  if (!outcome.ok) throw outcome.error;
  return outcome;
}

async function runDeterministicPipeline(params: {
  store: GigPlanStore;
  run: AgentRun;
  profile: Profile;
  existingJob: Job | null;
  context: BriefContext;
  input: string;
  feedback?: string;
  firstStep?: number;
}): Promise<{ replyText: string; steps: AgentStep[]; pendingActions: PendingAction[] }> {
  const { store, run, profile, existingJob, context, feedback, firstStep = 1 } = params;
  const tz = profile.zona_waktu || DEFAULT_TIMEZONE;
  const todayYmd = formatDateYmdInZone(new Date(), tz);
  const horizonEnd = addDaysToYmd(todayYmd, 30);

  const steps: AgentStep[] = [];
  const pendingActions: PendingAction[] = [];
  let stepNo = firstStep;

  const hasBrief = Boolean(existingJob) || context.briefs.length > 1;
  const kind = feedback ? "brief" : classifyMessage(params.input, hasBrief);
  if (kind === "di_luar" || kind === "bantuan" || (kind === "sapaan" && hasBrief)) {
    const replyText = {
      di_luar: OUT_OF_SCOPE_REPLY,
      bantuan: appHelpReply(params.input),
      sapaan:
        "Siap. Usulan sebelumnya tidak saya ubah. Tulis perubahan yang kamu mau, atau tempel brief baru.",
    }[kind];
    return { replyText, steps, pendingActions };
  }

  if (kind === "sapaan" || needsBriefFirst(context, existingJob)) {
    return {
      replyText:
        "Siap. Tempel brief dari klien di sini: jenis pekerjaan, jumlah halaman atau ukuran, batas revisi, kesiapan aset, dan tanggal deadline pasti. Belum ada usulan yang saya buat.",
      steps,
      pendingActions,
    };
  }

  const h = analyzeBrief({ context, existingJob, todayYmd, timeZone: tz });

  const s1 = await callAndLogTool({
    store,
    runId: run.id,
    stepNum: stepNo++,
    name: "get_user_settings",
    args: {},
  });
  steps.push(s1.step);

  const s2 = await callAndLogTool({
    store,
    runId: run.id,
    stepNum: stepNo++,
    name: "get_class_schedule",
    args: { tanggal_mulai: todayYmd, tanggal_selesai: horizonEnd },
  });
  steps.push(s2.step);

  const s3 = await callAndLogTool({
    store,
    runId: run.id,
    stepNum: stepNo++,
    name: "get_active_jobs",
    args: { tanggal_mulai: todayYmd, tanggal_selesai: horizonEnd },
  });
  steps.push(s3.step);

  {
    const sAnalysis = await callAndLogTool({
      store,
      runId: run.id,
      stepNum: stepNo++,
      name: "submit_brief_analysis",
      args: {
        ...(existingJob ? { job_id: existingJob.id } : {}),
        ringkasan: `Ringkasan pekerjaan ${h.inferredTitle}: ${h.briefText.slice(0, 240)}`,
        deliverables: h.deliverables,
        asumsi: [
          `Tarif dasar ${formatRp(profile.tarif_per_jam)}/jam`,
          `Termasuk maksimal ${h.revisi} kali revisi`,
          `Batas kapasitas ${profile.max_jam_per_hari} jam/hari dengan jeda ${profile.jeda_menit} menit`,
          ...h.deadline.catatan,
        ],
        bagian_belum_jelas: h.missing,
        pertanyaan_klarifikasi: h.questions,
        kompleksitas: h.kompleksitas,
        jam_estimasi: h.jamEstimasi,
      },
    });
    steps.push(sAnalysis.step);
  }

  const sPrice = await callAndLogTool({
    store,
    runId: run.id,
    stepNum: stepNo++,
    name: "calculate_price",
    args: {
      jam_estimasi: h.jamEstimasi,
      kompleksitas: h.kompleksitas,
      revisi_termasuk: h.revisi,
      kilat: h.wantsRush,
    },
  });
  steps.push(sPrice.step);
  const price = sPrice.result as PriceEstimateResult;

  const sSlots = await callAndLogTool({
    store,
    runId: run.id,
    stepNum: stepNo++,
    name: "find_free_slots",
    args: {
      jam_estimasi: h.jamEstimasi,
      tanggal_mulai: h.tanggalMulai,
      tanggal_batas: addDaysToYmd(h.tanggalMulai, 30),
      cadangan_persen: 20,
      ...(h.tanggalDikecualikan.length > 0
        ? { tanggal_dikecualikan: h.tanggalDikecualikan }
        : {}),
      ...(existingJob ? { ignore_job_id: existingJob.id } : {}),
    },
  });
  steps.push(sSlots.step);
  const slots = sSlots.result as FreeSlotsResult & { jam_kurang: number };
  // A partial allocation is reported, never proposed as if the work were fully scheduled.
  const blokUsulan = slots.terpenuhi ? slots.blok_usulan : [];
  const selesaiYmd = slots.tanggal_selesai_tercepat?.slice(0, 10) ?? null;

  if (blokUsulan.length > 0) {
    const sCheck = await callAndLogTool({
      store,
      runId: run.id,
      stepNum: stepNo++,
      name: "check_conflicts",
      args: {
        blok: blokUsulan,
        ...(existingJob ? { ignore_job_id: existingJob.id } : {}),
      },
    });
    steps.push(sCheck.step);
  }

  const clientDeadlineIso = h.deadline.iso ?? existingJob?.deadline_klien ?? null;
  const deadlineEval = clientDeadlineIso
    ? evaluateDeadline({
        deadline_klien: clientDeadlineIso,
        tanggal_selesai_tercepat: slots.tanggal_selesai_tercepat,
        harga_maks: price.harga_maks,
        persen_kilat: profile.persen_kilat,
      })
    : null;
  const kapasitasCukup = slots.terpenuhi && deadlineEval?.muat !== false;

  const draftLines = [
    `Halo ${h.inferredClient}, terima kasih untuk brief proyek "${h.inferredTitle}".`,
    "",
    `Estimasi pengerjaan sekitar ${h.jamEstimasi} jam dengan kisaran biaya ${formatRp(price.harga_min)} - ${formatRp(price.harga_maks)} (termasuk ${h.revisi} revisi).`,
  ];

  if (!slots.terpenuhi) {
    draftLines.push(
      "Dengan jadwal saya saat ini, lingkup sebesar ini belum bisa saya pastikan selesai. Apakah lingkupnya bisa dikurangi atau waktunya diperpanjang?",
    );
  } else if (deadlineEval && !deadlineEval.muat) {
    draftLines.push(
      `Perkiraan selesai tercepat menurut jadwal saya adalah ${selesaiYmd}. Apakah deadline bisa digeser ke tanggal tersebut?`,
    );
  } else if (h.wantsRush && price.harga_kilat) {
    draftLines.push(
      `Dengan opsi prioritas kilat (+${profile.persen_kilat}%), total biayanya ${formatRp(price.harga_kilat)}.`,
    );
  }

  if (h.questions.length > 0) {
    draftLines.push("", "Sebelum kita mulai, mohon konfirmasi beberapa detail ini:");
    h.questions.forEach((q, i) => draftLines.push(`${i + 1}. ${q}`));
  }
  draftLines.push("", "Terima kasih!");
  const replyDraft = draftLines.join("\n");

  const proposedJobPayload: Record<string, unknown> = {
    ...(existingJob ? { job_id: existingJob.id } : {}),
    klien: h.inferredClient,
    kontak_klien: h.kontakKlien,
    judul: h.inferredTitle,
    brief_text: (existingJob?.brief_text || h.briefText).slice(0, 10000),
    jam_estimasi: h.jamEstimasi,
    harga_min: price.harga_min,
    harga_maks: price.harga_maks,
    ...(h.wantsRush && price.harga_kilat && kapasitasCukup
      ? { harga_final: price.harga_kilat }
      : {}),
    ...(clientDeadlineIso ? { deadline_klien: clientDeadlineIso } : {}),
    // A new job has no id yet, so its blocks and draft are approved together with it.
    ...(existingJob
      ? {}
      : {
          ...(blokUsulan.length > 0 ? { blok_usulan: blokUsulan } : {}),
          draf_balasan: replyDraft,
        }),
  };

  const sPropJob = await callAndLogTool({
    store,
    runId: run.id,
    stepNum: stepNo++,
    name: "propose_create_job",
    args: proposedJobPayload,
  });
  steps.push(sPropJob.step);
  pendingActions.push(sPropJob.result as PendingAction);

  if (existingJob && blokUsulan.length > 0) {
    const sPropBlocks = await callAndLogTool({
      store,
      runId: run.id,
      stepNum: stepNo++,
      name: "propose_schedule_blocks",
      args: {
        job_id: existingJob.id,
        blok: blokUsulan,
      },
    });
    steps.push(sPropBlocks.step);
    pendingActions.push(sPropBlocks.result as PendingAction);
  }

  if (existingJob) {
    const sPropReply = await callAndLogTool({
      store,
      runId: run.id,
      stepNum: stepNo++,
      name: "propose_client_reply",
      args: {
        job_id: existingJob.id,
        isi: replyDraft,
      },
    });
    steps.push(sPropReply.step);
    pendingActions.push(sPropReply.result as PendingAction);
  }

  const summaryParts = [
    feedback
      ? `Usulan sudah saya revisi berdasarkan catatanmu ("${feedback}").`
      : `Brief untuk "${h.inferredTitle}" sudah dianalisis.`,
    `Estimasi ${h.jamEstimasi} jam (+20% cadangan = ${slots.jam_dengan_cadangan} jam), kompleksitas ${h.kompleksitas}/5, kisaran harga ${formatRp(price.harga_min)} - ${formatRp(price.harga_maks)}${h.wantsRush && price.harga_kilat ? ` (opsi kilat: ${formatRp(price.harga_kilat)})` : ""}.`,
  ];

  if (h.deadline.catatan.length > 0) {
    summaryParts.push(h.deadline.catatan.join("\n"));
  }
  if (h.tanggalDikecualikan.length > 0) {
    summaryParts.push(
      `Tanggal yang tidak dipakai sesuai permintaanmu: ${h.tanggalDikecualikan.join(", ")}.`,
    );
  }

  if (!slots.terpenuhi) {
    summaryParts.push(
      `Jadwal belum cukup: baru ada ${slots.jam_teralokasi} dari ${slots.jam_dengan_cadangan} jam dalam 30 hari, kurang ${slots.jam_kurang} jam. Saya tidak mengusulkan blok kalender. Pilihannya: (1) kurangi lingkup, (2) perpanjang waktu pengerjaan, atau (3) tambah kapasitas harian. Biaya kilat saja tidak menambah jam kosong.`,
    );
  } else if (deadlineEval && !deadlineEval.muat) {
    summaryParts.push(
      `Deadline klien ${clientDeadlineIso?.slice(0, 10)} belum muat; perkiraan selesai tercepat ${selesaiYmd}. Pilihannya: (1) minta klien menggeser deadline, (2) biaya kilat +${profile.persen_kilat}% jika kamu bersedia menambah jam kerja, atau (3) tolak sopan.`,
    );
  } else {
    summaryParts.push(
      `Tersedia ${blokUsulan.length} blok kerja bebas bentrok dengan perkiraan selesai ${selesaiYmd}.${deadlineEval ? "" : " Deadline klien belum pasti, jadi ini belum menjadi janji ke klien."}`,
    );
  }

  if (h.questions.length > 0) {
    summaryParts.push(
      `Bagian yang perlu diklarifikasi ke klien:\n${h.questions.map((q, i) => `${i + 1}. ${q}`).join("\n")}`,
    );
  }

  summaryParts.push(
    "Belum ada perubahan yang disimpan ke Papan Job atau Kalender. Tinjau kartu persetujuan di bawah untuk Setuju, Ubah, atau Tolak.",
  );

  return {
    replyText: summaryParts.join("\n\n"),
    steps,
    pendingActions,
  };
}

function isSameProposal(older: PendingAction, newer: PendingAction): boolean {
  if (older.tipe_aksi !== newer.tipe_aksi) return false;
  if (newer.tipe_aksi !== "create_job") {
    return older.payload.job_id === newer.payload.job_id;
  }
  const key = (a: PendingAction) =>
    `${String(a.payload.klien)}|${String(a.payload.judul)}`.trim().toLowerCase();
  return key(older) === key(newer);
}

// A replaced proposal must no longer be approvable, otherwise the same work is saved twice.
async function supersedeOldProposals(params: {
  store: GigPlanStore;
  history: ChatMessage[];
  newActions: PendingAction[];
  isRevision: boolean;
}): Promise<void> {
  const { store, history, newActions, isRevision } = params;
  const runIds = [
    ...new Set(history.map((m) => m.run_id).filter((id): id is string => Boolean(id))),
  ];
  if (runIds.length === 0 || newActions.length === 0) return;

  const previousRunId = runIds[runIds.length - 1];
  const waiting = await store.listPendingActions({ runIds, status: "menunggu" });
  for (const older of waiting) {
    const replaced = newActions.some(
      (newer) =>
        isSameProposal(older, newer) ||
        (isRevision &&
          older.run_id === previousRunId &&
          older.tipe_aksi === "create_job" &&
          newer.tipe_aksi === "create_job"),
    );
    if (!replaced) continue;
    await store.claimPendingAction(older.id, {
      status: "ditolak",
      alasan: "Digantikan oleh usulan terbaru.",
      diputuskan_pada: new Date().toISOString(),
    });
  }
}

// Approving a new job stores its id on the run, so later messages can find the same job.
async function findThreadJob(
  store: GigPlanStore,
  thread: ChatThread,
  history: ChatMessage[],
): Promise<Job | null> {
  if (thread.job_id) return store.getJob(thread.job_id);
  const runIds = [...new Set(history.map((m) => m.run_id))].reverse();
  for (const runId of runIds) {
    const jobId = runId ? (await store.getAgentRun(runId))?.job_id : null;
    const job = jobId ? await store.getJob(jobId) : null;
    if (job) return job;
  }
  return null;
}

const PRICE_PATTERN = /harga|tarif|biaya|diskon|kilat|\brp\.?\s?\d|\d\s?(?:rb|ribu|jt|juta)\b/i;

// Total time Gemini may use in one run before the saved or local result is returned.
const RUN_BUDGET_MS = 90_000;

interface EngineResult {
  replyText: string;
  steps: AgentStep[];
  pendingActions: PendingAction[];
  engine: RunAgentOutcome["engine"];
  errorMessage?: string;
  incomplete?: boolean;
}

async function runGeminiLoop(params: {
  store: GigPlanStore;
  run: AgentRun;
  profile: Profile;
  existingJob: Job | null;
  history: ChatMessage[];
  context: BriefContext;
  input: string;
  feedback?: string;
  todayYmd: string;
  maxSteps: number;
}): Promise<EngineResult> {
  const { store, run, profile, existingJob, history, context, feedback } = params;
  const systemInstruction = buildSystemPrompt(profile, params.todayYmd);
  const briefText = context.briefs.join("\n");
  const userPrompt = [
    existingJob
      ? `Konteks job aktif: id=${existingJob.id}, judul="${existingJob.judul}", klien="${existingJob.klien}", deadline_klien=${existingJob.deadline_klien ?? "belum ada"}.`
      : "Konteks: belum ada job terpilih (bisa usulkan pembuatan job baru dengan propose_create_job).",
    wrapUntrustedBrief(feedback ? briefText : params.input, feedback),
  ].join("\n\n");

  const contents = buildHistoryContents(history);
  const currentPart = { text: userPrompt };
  const lastContent = contents[contents.length - 1];
  if (lastContent?.role === "user") {
    lastContent.parts = [...(lastContent.parts ?? []), currentPart];
  } else {
    contents.push({ role: "user", parts: [currentPart] });
  }

  const steps: AgentStep[] = [];
  const completedProposals = new Map<string, Record<string, unknown>>();
  let replyText = "";
  let reachedLimit = true;
  const deadline = Date.now() + RUN_BUDGET_MS;
  let preferredModel: string | undefined;
  // The final price is the user's decision, so the model may only set it after the user brought
  // it up. The first brief of a new job is client text and does not count.
  const userFollowUps = history
    .filter((m) => m.role === "user")
    .slice(1)
    .map((m) => m.content);
  if (feedback || existingJob || history.length > 0) {
    userFollowUps.push(feedback ?? params.input);
  }
  let mayProposeFinalPrice = userFollowUps.some((text) => PRICE_PATTERN.test(text));

  for (let loop = 0; loop < params.maxSteps; loop += 1) {
    let turn: Awaited<ReturnType<typeof generateAgentTurn>>;
    try {
      turn = await generateAgentTurn({
        contents,
        systemInstruction,
        deadline,
        preferredModel,
      });
      preferredModel = turn.modelUsed;
    } catch (error) {
      // Only this error carries a message that is safe to show.
      const reason =
        error instanceof Error && error.name === "GeminiUnavailableError"
          ? ` (${error.message})`
          : "";
      const saved = await store.listPendingActions({ runIds: [run.id] });
      if (saved.length > 0) {
        return {
          replyText: `Koneksi ke Gemini terputus${reason} setelah ${saved.length} usulan tersimpan. Usulan itu tidak saya ulang, tetapi analisisnya mungkin belum lengkap. Tinjau kartu di bawah, atau kirim pesan lagi untuk melanjutkan.`,
          steps,
          pendingActions: saved,
          engine: "gemini",
          errorMessage: "Layanan Gemini gagal setelah usulan tersimpan.",
        };
      }

      // Nothing was proposed yet, so the local engine can safely take over.
      const fallback = await runDeterministicPipeline({
        store,
        run,
        profile,
        existingJob,
        context,
        input: params.input,
        feedback,
        firstStep: steps.length + 1,
      });
      return {
        replyText: `Gemini sedang tidak tersedia${reason}, jadi hasil ini dibuat oleh mode lokal.\n\n${fallback.replyText}`,
        steps: [...steps, ...fallback.steps],
        pendingActions: fallback.pendingActions,
        engine: "local_deterministic",
        errorMessage: "Layanan Gemini gagal; memakai mode lokal.",
      };
    }

    if (turn.functionCalls.length === 0) {
      replyText = toPlainText(turn.text);
      reachedLimit = false;
      break;
    }

    contents.push(
      turn.content?.parts?.length
        ? { ...turn.content, role: "model" }
        : {
            role: "model",
            parts: turn.functionCalls.map((fc) => ({ functionCall: fc })),
          },
    );

    const responseParts: Part[] = [];
    for (const call of turn.functionCalls) {
      const args = { ...call.args };
      if (call.name === "propose_create_job" && !args.job_id) {
        // The model only sees a redacted brief, so the original text is restored locally.
        args.brief_text = briefText.slice(0, 10000);
        args.kontak_klien = extractPhone(briefText) ?? "";
      }

      if (!mayProposeFinalPrice) delete args.harga_final;
      for (const field of ["draf_balasan", "isi"]) {
        if (typeof args[field] === "string") args[field] = toPlainText(args[field]);
      }

      const isProposal = call.name.startsWith("propose_");
      const key = `${call.name}:${JSON.stringify(args)}`;
      let response = completedProposals.get(key);
      if (!response) {
        const outcome = await tryAndLogTool({
          store,
          runId: run.id,
          stepNum: steps.length + 1,
          name: call.name,
          args,
        });
        steps.push(outcome.step);
        response = outcome.ok
          ? redactForModel(toRecord(outcome.result))
          : { error: outcome.message };
        if (outcome.ok && isProposal) completedProposals.set(key, response);
        if (outcome.ok && call.name === "calculate_price" && args.kilat === true) {
          mayProposeFinalPrice = true;
        }
      }
      responseParts.push({
        functionResponse: {
          ...(call.id ? { id: call.id } : {}),
          name: call.name,
          response,
        },
      });
    }
    contents.push({ role: "user", parts: responseParts });

    if (completedProposals.size > 0 && turn.text.trim()) {
      replyText = toPlainText(turn.text);
      reachedLimit = false;
      break;
    }
  }

  const pendingActions = await store.listPendingActions({ runIds: [run.id] });
  if (reachedLimit) {
    return {
      replyText:
        pendingActions.length > 0
          ? `Batas ${params.maxSteps} langkah tercapai sebelum analisis tuntas. ${pendingActions.length} usulan sudah tersimpan; periksa kelengkapannya sebelum menyetujui.`
          : `Batas ${params.maxSteps} langkah tercapai dan belum ada usulan yang dibuat. Coba kirim ulang dengan brief yang lebih ringkas.`,
      steps,
      pendingActions,
      engine: "gemini",
      errorMessage: `Batas ${params.maxSteps} langkah agen tercapai.`,
      incomplete: pendingActions.length === 0,
    };
  }

  if (replyText.includes(OUT_OF_SCOPE_MARKER)) {
    replyText =
      pendingActions.length > 0
        ? replyText.replaceAll(OUT_OF_SCOPE_MARKER, "").trim()
        : OUT_OF_SCOPE_REPLY;
  }
  if (!replyText) {
    replyText =
      pendingActions.length > 0
        ? `Saya sudah menyiapkan ${pendingActions.length} kartu usulan berdasarkan jadwal dan tarifmu. Tinjau kartu di bawah sebelum menyetujui.`
        : "Gemini tidak memberi jawaban dan belum ada usulan yang dibuat. Coba kirim ulang atau tambahkan detail brief.";
  }
  return { replyText, steps, pendingActions, engine: "gemini" };
}

export async function runAgent(params: RunAgentParams): Promise<RunAgentOutcome> {
  const { store, jobId = null, threadId = null, feedback } = params;
  const env = getServerEnv();

  await enforceAgentRateLimit(store, env.RATE_LIMIT_PER_MINUTE);

  const profile = await store.getOrCreateProfile();
  let existingJob = jobId ? await store.getJob(jobId) : null;

  let thread = threadId ? await store.getChatThread(threadId) : null;
  const messages = thread ? await store.listChatMessages(thread.id) : [];
  const history = withoutRefused(messages);
  // The page resends the last message with a revision, and that one may have been refused.
  const isSame = (m: ChatMessage) => m.role === "user" && m.content === params.input.trim();
  const input =
    feedback && messages.some(isSame) && !history.some(isSame)
      ? (history.findLast((m) => m.role === "user")?.content ?? params.input)
      : params.input;
  if (thread && !existingJob) {
    existingJob = await findThreadJob(store, thread, history);
  }
  if (!thread) {
    const title =
      existingJob?.judul ??
      (input.trim().split(/[.!?\n]/)[0].slice(0, 48) || "Chat baru");
    thread = await store.createChatThread({
      job_id: existingJob?.id ?? null,
      judul: title,
    });
  } else if (existingJob && !thread.job_id) {
    await store.touchChatThread(thread.id, { job_id: existingJob.id });
    thread = { ...thread, job_id: existingJob.id };
  }

  const context = collectBriefContext({ history, input, feedback, existingJob });
  const run = await store.createAgentRun({
    job_id: existingJob?.id ?? null,
    input: feedback ? `${input}\n[Revisi]: ${feedback}` : input,
  });

  const userMessage = await store.createChatMessage({
    thread_id: thread.id,
    run_id: run.id,
    role: "user",
    content: feedback ? `${REVISION_PREFIX}${feedback}` : input,
  });

  const todayYmd = formatDateYmdInZone(
    new Date(),
    profile.zona_waktu || DEFAULT_TIMEZONE,
  );

  let result: EngineResult;
  try {
    result = isGeminiConfigured()
      ? await runGeminiLoop({
          store,
          run,
          profile,
          existingJob,
          history,
          context,
          input,
          feedback,
          todayYmd,
          maxSteps: env.AGENT_MAX_STEPS,
        })
      : {
          ...(await runDeterministicPipeline({
            store,
            run,
            profile,
            existingJob,
            context,
            input,
            feedback,
          })),
          engine: "local_deterministic",
        };
    await supersedeOldProposals({
      store,
      history,
      newActions: result.pendingActions,
      isRevision: Boolean(feedback),
    });
  } catch (error) {
    await store.updateAgentRun(run.id, {
      status: "gagal",
      error_message: "Agen gagal menyelesaikan proses.",
    });
    throw error;
  }

  const finalStatus = result.incomplete
    ? "gagal"
    : result.pendingActions.length > 0
      ? "menunggu_persetujuan"
      : "selesai";
  const updatedRun = (await store.updateAgentRun(run.id, {
    status: finalStatus,
    ...(result.errorMessage ? { error_message: result.errorMessage } : {}),
  })) ?? {
    ...run,
    status: finalStatus,
  };

  const assistantMessage = await store.createChatMessage({
    thread_id: thread.id,
    run_id: run.id,
    role: "assistant",
    content: result.replyText,
  });

  return {
    run: updatedRun,
    thread,
    user_message: userMessage,
    assistant_message: assistantMessage,
    steps: result.steps,
    pending_actions: result.pendingActions,
    engine: result.engine,
  };
}
