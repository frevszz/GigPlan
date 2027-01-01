import type { Content } from "@google/genai";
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
import { wrapUntrustedBrief } from "@/lib/agent/guardrails";
import { buildSystemPrompt } from "@/lib/agent/prompts";
import { enforceAgentRateLimit } from "@/lib/agent/rateLimit";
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

function extractBriefHeuristics(input: string, existingJob: Job | null, feedback?: string) {
  const combined = `${input} ${feedback ?? ""}`.toLowerCase();

  let jamEstimasi = existingJob?.jam_estimasi ?? 12;
  let kompleksitas: 1 | 2 | 3 | 4 | 5 = existingJob?.brief_analysis?.kompleksitas ?? 3;
  const deliverables: string[] = [];

  if (combined.includes("company profile") || combined.includes("5 halaman")) {
    jamEstimasi = 20;
    kompleksitas = 4;
    deliverables.push("Struktur website multi-halaman", "Desain responsif", "Form penawaran");
  } else if (combined.includes("landing page") || combined.includes("kopi")) {
    jamEstimasi = 14;
    kompleksitas = 3;
    deliverables.push("Struktur landing page dan navigasi", "Bagian menu & galeri", "Form kontak");
  } else if (combined.includes("poster") || combined.includes("feed") || combined.includes("banner")) {
    jamEstimasi = 6;
    kompleksitas = 2;
    deliverables.push("Desain poster utama", "Adaptasi media sosial", "Berkas siap cetak");
  } else if (combined.includes("katalog") || combined.includes("menu")) {
    jamEstimasi = 10;
    kompleksitas = 3;
    deliverables.push("Tata letak katalog responsif", "Kartu produk dan kategori");
  } else if (combined.includes("aplikasi") || combined.includes("dashboard") || combined.includes("e-commerce")) {
    jamEstimasi = 24;
    kompleksitas = 5;
    deliverables.push("Perancangan antarmuka utama", "Implementasi modul inti", "Pengujian dasar");
  } else {
    deliverables.push("Perancangan awal sesuai brief", "Implementasi utama", "Penyesuaian revisi");
  }

  const hoursMatch = combined.match(/(\d{1,3})\s*jam/);
  if (hoursMatch) {
    const parsed = Number(hoursMatch[1]);
    if (parsed > 0 && parsed <= 200) jamEstimasi = parsed;
  }

  const phoneMatch = input.match(/(?:\+62|08)[\d\s-]{8,16}/);
  const kontakKlien = phoneMatch?.[0]?.trim() ?? existingJob?.kontak_klien ?? "";

  const wantsRush =
    combined.includes("kilat") ||
    combined.includes("urgent") ||
    combined.includes("besok") ||
    combined.includes("cepat");

  const shiftDays =
    combined.includes("minggu depan") || combined.includes("geser")
      ? 5
      : combined.includes("tunda")
        ? 3
        : 1;

  const missing: string[] = [];
  const questions: string[] = [];
  if (!combined.includes("halaman") && !combined.includes("poster") && !combined.includes("logo")) {
    missing.push("Jumlah halaman atau ukuran deliverable");
    questions.push("Berapa jumlah halaman atau variasi desain yang dibutuhkan?");
  }
  if (!combined.includes("revisi")) {
    missing.push("Batas jumlah revisi yang diharapkan");
    questions.push("Apakah batas standar 2 kali revisi sudah sesuai?");
  }
  if (!combined.includes("aset") && !combined.includes("foto") && !combined.includes("logo")) {
    missing.push("Kesiapan aset foto, teks, dan logo");
    questions.push("Apakah materi foto, logo, dan teks sudah siap dikirim?");
  }
  if (!combined.match(/\d{4}-\d{2}-\d{2}/) && !combined.includes("jan") && !combined.includes("feb")) {
    missing.push("Tanggal deadline pasti");
    questions.push("Tanggal pasti berapa proyek ini harus sudah selesai?");
  }

  const inferredTitle =
    existingJob?.judul ??
    (combined.includes("landing page")
      ? "Landing page klien baru"
      : combined.includes("poster")
        ? "Desain poster klien baru"
        : combined.includes("company profile")
          ? "Website company profile"
          : input.trim().split(/[.!?\n]/)[0].slice(0, 60) || "Proyek freelance baru");

  const clientMatch = input.match(/(?:klien|client|brand|untuk|buat)\s+([A-Z][\w\s]{2,28})/);
  const inferredClient =
    existingJob?.klien ?? clientMatch?.[1]?.trim() ?? "Klien baru";

  return {
    jamEstimasi,
    kompleksitas,
    deliverables,
    kontakKlien,
    wantsRush,
    shiftDays,
    missing,
    questions,
    inferredTitle,
    inferredClient,
  };
}

async function callAndLogTool(params: {
  store: GigPlanStore;
  runId: string;
  stepNum: number;
  name: string;
  args: Record<string, unknown>;
}): Promise<{ result: unknown; step: AgentStep }> {
  const { store, runId, stepNum, name, args } = params;
  try {
    const out = await executeRegisteredTool(name, args, {
      userId: store.userId,
      runId,
      store,
    });
    const step = await store.createAgentStep({
      run_id: runId,
      nomor: stepNum,
      nama_alat: name,
      argumen: args,
      hasil:
        out && typeof out === "object" && !Array.isArray(out)
          ? (out as Record<string, unknown>)
          : { value: out },
      status: "berhasil",
    });
    return { result: out, step };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Tool execution failed";
    await store.createAgentStep({
      run_id: runId,
      nomor: stepNum,
      nama_alat: name,
      argumen: args,
      hasil: { error: msg },
      status: "gagal",
    });
    throw error;
  }
}

async function runDeterministicPipeline(params: {
  store: GigPlanStore;
  run: AgentRun;
  profile: Profile;
  existingJob: Job | null;
  input: string;
  feedback?: string;
}): Promise<{ replyText: string; steps: AgentStep[]; pendingActions: PendingAction[] }> {
  const { store, run, profile, existingJob, input, feedback } = params;
  const tz = profile.zona_waktu || DEFAULT_TIMEZONE;
  const todayYmd = formatDateYmdInZone(new Date(), tz);
  const horizonEnd = addDaysToYmd(todayYmd, 30);

  const steps: AgentStep[] = [];
  const pendingActions: PendingAction[] = [];
  let stepNo = 1;

  const h = extractBriefHeuristics(input, existingJob, feedback);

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

  if (existingJob) {
    const sAnalysis = await callAndLogTool({
      store,
      runId: run.id,
      stepNum: stepNo++,
      name: "submit_brief_analysis",
      args: {
        job_id: existingJob.id,
        ringkasan: `Ringkasan pekerjaan ${h.inferredTitle}: ${input.trim().slice(0, 240)}`,
        deliverables: h.deliverables,
        asumsi: [
          `Tarif dasar ${formatRp(profile.tarif_per_jam)}/jam`,
          "Termasuk maksimal 2 kali revisi",
          `Batas kapasitas ${profile.max_jam_per_hari} jam/hari dengan jeda ${profile.jeda_menit} menit`,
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
      revisi_termasuk: 2,
      kilat: h.wantsRush,
    },
  });
  steps.push(sPrice.step);
  const price = sPrice.result as PriceEstimateResult;

  const startSearchYmd = addDaysToYmd(todayYmd, h.shiftDays);
  const sSlots = await callAndLogTool({
    store,
    runId: run.id,
    stepNum: stepNo++,
    name: "find_free_slots",
    args: {
      jam_estimasi: h.jamEstimasi,
      tanggal_mulai: startSearchYmd,
      tanggal_batas: addDaysToYmd(startSearchYmd, 30),
      cadangan_persen: 20,
      ...(existingJob ? { ignore_job_id: existingJob.id } : {}),
    },
  });
  steps.push(sSlots.step);
  const slots = sSlots.result as FreeSlotsResult;

  if (slots.blok_usulan.length > 0) {
    const sCheck = await callAndLogTool({
      store,
      runId: run.id,
      stepNum: stepNo++,
      name: "check_conflicts",
      args: {
        blok: slots.blok_usulan,
        ...(existingJob ? { ignore_job_id: existingJob.id } : {}),
      },
    });
    steps.push(sCheck.step);
  }

  const clientDeadlineIso =
    existingJob?.deadline_klien ?? `${addDaysToYmd(todayYmd, 3)}T17:00:00+07:00`;
  const deadlineEval = evaluateDeadline({
    deadline_klien: clientDeadlineIso,
    tanggal_selesai_tercepat: slots.tanggal_selesai_tercepat,
    harga_maks: price.harga_maks,
    persen_kilat: profile.persen_kilat,
  });

  const draftLines = [
    `Halo ${h.inferredClient}, terima kasih untuk brief proyek "${h.inferredTitle}".`,
    "",
    `Estimasi pengerjaan sekitar ${h.jamEstimasi} jam dengan kisaran biaya ${formatRp(price.harga_min)} - ${formatRp(price.harga_maks)} (termasuk 2 revisi).`,
  ];

  if (h.wantsRush && price.harga_kilat) {
    draftLines.push(
      `Dengan opsi prioritas kilat (+${profile.persen_kilat}%), total biayanya ${formatRp(price.harga_kilat)}.`,
    );
  } else if (!deadlineEval.muat && slots.tanggal_selesai_tercepat) {
    const earliestYmd = slots.tanggal_selesai_tercepat.slice(0, 10);
    draftLines.push(
      `Karena ada jadwal kuliah/ujian minggu ini, slot selesai tercepat adalah ${earliestYmd}. Apakah deadline bisa digeser ke tanggal tersebut, atau ingin opsi kilat (+${profile.persen_kilat}% menjadi ${formatRp(Math.round(price.harga_maks * (1 + profile.persen_kilat / 100)))})?`,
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
    status: "negosiasi",
    brief_text: existingJob?.brief_text || input.trim(),
    jam_estimasi: h.jamEstimasi,
    harga_min: price.harga_min,
    harga_maks: price.harga_maks,
    ...(h.wantsRush && price.harga_kilat ? { harga_final: price.harga_kilat } : {}),
    deadline_klien: clientDeadlineIso,
    ...(slots.tanggal_selesai_tercepat
      ? { deadline_disepakati: slots.tanggal_selesai_tercepat }
      : {}),
  };

  const sPropJob = await callAndLogTool({
    store,
    runId: run.id,
    stepNum: stepNo++,
    name: "propose_create_job",
    args: proposedJobPayload,
  });
  steps.push(sPropJob.step);
  const createdJobAction = sPropJob.result as PendingAction;

  // For brand-new jobs without an existing ID, attach proposed blocks and draft into preview/payload
  // so one approval creates the job, active calendar blocks, and client draft together.
  if (!existingJob && (slots.blok_usulan.length > 0 || replyDraft)) {
    createdJobAction.payload = {
      ...createdJobAction.payload,
      blok_usulan: slots.blok_usulan,
      draf_balasan: replyDraft,
    };
    createdJobAction.pratinjau = {
      ...createdJobAction.pratinjau,
      blok_usulan: slots.blok_usulan,
      draf_balasan: replyDraft,
    };
    await store.claimPendingAction(createdJobAction.id, {
      status: "menunggu",
      payload: createdJobAction.payload,
      diputuskan_pada: "",
    });
    await store.revertPendingActionToWaiting(createdJobAction.id);
  }
  pendingActions.push(createdJobAction);

  if (existingJob && slots.blok_usulan.length > 0) {
    const sPropBlocks = await callAndLogTool({
      store,
      runId: run.id,
      stepNum: stepNo++,
      name: "propose_schedule_blocks",
      args: {
        job_id: existingJob.id,
        blok: slots.blok_usulan,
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

  if (!deadlineEval.muat) {
    summaryParts.push(
      `Deadline awal belum muat terhadap jadwal kuliah/ujian. Pilihan alternatif: (1) geser deadline ke ${slots.tanggal_selesai_tercepat?.slice(0, 10) ?? "minggu berikutnya"}, (2) aktifkan biaya kilat +${profile.persen_kilat}%, atau (3) tolak sopan.`,
    );
  } else if (slots.tanggal_selesai_tercepat) {
    summaryParts.push(
      `Tersedia ${slots.blok_usulan.length} blok kerja bebas bentrok hingga ${slots.tanggal_selesai_tercepat.slice(0, 10)}.`,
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

export async function runAgent(params: RunAgentParams): Promise<RunAgentOutcome> {
  const { store, input, jobId = null, threadId = null, feedback } = params;
  const env = getServerEnv();

  await enforceAgentRateLimit(store, env.RATE_LIMIT_PER_MINUTE);

  const profile = await store.getOrCreateProfile();
  const existingJob = jobId ? await store.getJob(jobId) : null;

  let thread = threadId ? await store.getChatThread(threadId) : null;
  if (!thread) {
    const title =
      existingJob?.judul ??
      (input.trim().split(/[.!?\n]/)[0].slice(0, 48) || "Chat baru");
    thread = await store.createChatThread({
      job_id: existingJob?.id ?? null,
      judul: title,
    });
  }

  const run = await store.createAgentRun({
    job_id: existingJob?.id ?? thread.job_id ?? null,
    input: feedback ? `${input}\n[Revisi]: ${feedback}` : input,
  });

  const userMessage = await store.createChatMessage({
    thread_id: thread.id,
    run_id: run.id,
    role: "user",
    content: feedback ? `Revisi usulan: ${feedback}` : input,
  });

  const tz = profile.zona_waktu || DEFAULT_TIMEZONE;
  const todayYmd = formatDateYmdInZone(new Date(), tz);

  let replyText = "";
  let steps: AgentStep[] = [];
  let pendingActions: PendingAction[] = [];
  let engine: "gemini" | "local_deterministic" = "local_deterministic";

  if (isGeminiConfigured()) {
    try {
      engine = "gemini";
      const systemInstruction = buildSystemPrompt(profile, todayYmd);
      const userPrompt = [
        existingJob
          ? `Konteks job aktif: id=${existingJob.id}, judul="${existingJob.judul}", klien="${existingJob.klien}", deadline_klien=${existingJob.deadline_klien ?? "belum ada"}.`
          : "Konteks: belum ada job terpilih (bisa usulkan pembuatan job baru dengan propose_create_job).",
        wrapUntrustedBrief(input, feedback),
      ].join("\n\n");

      const contents: Content[] = [{ role: "user", parts: [{ text: userPrompt }] }];
      let stepCounter = 1;

      for (let loop = 0; loop < env.AGENT_MAX_STEPS; loop += 1) {
        const turn = await generateAgentTurn({ contents, systemInstruction });

        if (turn.functionCalls.length === 0) {
          replyText = turn.text.trim();
          break;
        }

        contents.push({
          role: "model",
          parts: turn.functionCalls.map((fc) => ({
            functionCall: { name: fc.name, args: fc.args },
          })),
        });

        const responseParts: Array<{
          functionResponse: { name: string; response: Record<string, unknown> };
        }> = [];

        for (const call of turn.functionCalls) {
          const { result, step } = await callAndLogTool({
            store,
            runId: run.id,
            stepNum: stepCounter++,
            name: call.name,
            args: call.args,
          });
          steps.push(step);
          responseParts.push({
            functionResponse: {
              name: call.name,
              response:
                result && typeof result === "object" && !Array.isArray(result)
                  ? (result as Record<string, unknown>)
                  : { result },
            },
          });
        }

        contents.push({ role: "user", parts: responseParts });

        pendingActions = await store.listPendingActions({ runIds: [run.id] });
        if (pendingActions.length > 0 && turn.text.trim()) {
          replyText = turn.text.trim();
          break;
        }
      }

      pendingActions = await store.listPendingActions({ runIds: [run.id] });
      if (!replyText) {
        replyText =
          pendingActions.length > 0
            ? `Saya sudah menyiapkan ${pendingActions.length} kartu usulan berdasarkan jadwal dan tarifmu. Tinjau kartu di bawah sebelum menyetujui.`
            : "Analisis selesai. Tulis detail tambahan jika ingin saya membuat usulan jadwal atau harga.";
      }
    } catch {
      // Fall back to deterministic pipeline so the app stays usable when Gemini quota is exhausted.
      engine = "local_deterministic";
      steps = [];
      const fallback = await runDeterministicPipeline({
        store,
        run,
        profile,
        existingJob,
        input,
        feedback,
      });
      replyText = fallback.replyText;
      steps = fallback.steps;
      pendingActions = fallback.pendingActions;
    }
  } else {
    const localOut = await runDeterministicPipeline({
      store,
      run,
      profile,
      existingJob,
      input,
      feedback,
    });
    replyText = localOut.replyText;
    steps = localOut.steps;
    pendingActions = localOut.pendingActions;
  }

  const finalStatus =
    pendingActions.length > 0 ? "menunggu_persetujuan" : "selesai";
  const updatedRun =
    (await store.updateAgentRun(run.id, { status: finalStatus })) ?? {
      ...run,
      status: finalStatus,
    };

  const assistantMessage = await store.createChatMessage({
    thread_id: thread.id,
    run_id: run.id,
    role: "assistant",
    content: replyText,
  });

  return {
    run: updatedRun,
    thread,
    user_message: userMessage,
    assistant_message: assistantMessage,
    steps,
    pending_actions: pendingActions,
    engine,
  };
}
