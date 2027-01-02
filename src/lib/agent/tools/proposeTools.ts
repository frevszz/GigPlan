import type { z } from "zod";
import type { BriefAnalysis } from "@/types";
import type {
  proposeClientReplySchema,
  proposeCreateJobToolSchema,
  proposeScheduleBlocksSchema,
  submitBriefAnalysisSchema,
} from "@/lib/agent/schemas";
import { checkConflictsTool } from "@/lib/agent/tools/computeTools";
import type { ToolContext } from "@/lib/agent/tools/types";
import { ApiError } from "@/lib/utils/http";

export async function submitBriefAnalysisTool(
  args: z.infer<typeof submitBriefAnalysisSchema>,
  ctx: ToolContext,
) {
  const analysis: BriefAnalysis = {
    ringkasan: args.ringkasan,
    deliverables: args.deliverables,
    asumsi: args.asumsi,
    bagian_belum_jelas: args.bagian_belum_jelas,
    pertanyaan_klarifikasi: args.pertanyaan_klarifikasi,
    kompleksitas: args.kompleksitas as 1 | 2 | 3 | 4 | 5,
    jam_estimasi: args.jam_estimasi,
  };

  const job = args.job_id ? await ctx.store.getJob(args.job_id) : null;
  if (args.job_id && !job) {
    throw new ApiError(404, "job_not_found", "Job tidak ditemukan untuk analisis brief.");
  }

  // Kept in the activity log only. It reaches the job after the user approves the proposal.
  return {
    ...(job ? { id: job.id, judul: job.judul } : {}),
    brief_analysis: analysis,
    jam_estimasi: args.jam_estimasi,
    tersimpan_ke_job: false,
  };
}

async function findLatestAnalysis(ctx: ToolContext): Promise<BriefAnalysis | undefined> {
  const steps = await ctx.store.listAgentSteps(ctx.runId);
  const latest = steps
    .filter((s) => s.nama_alat === "submit_brief_analysis" && s.status === "berhasil")
    .pop();
  return latest?.hasil?.brief_analysis as BriefAnalysis | undefined;
}

function sumBlockHours(blocks: Array<{ mulai: string; selesai: string }>): number {
  const ms = blocks.reduce(
    (sum, b) => sum + (Date.parse(b.selesai) - Date.parse(b.mulai)),
    0,
  );
  return Number((ms / 3_600_000).toFixed(2));
}

export async function proposeCreateJobTool(
  args: z.infer<typeof proposeCreateJobToolSchema>,
  ctx: ToolContext,
) {
  const existingJob = args.job_id ? await ctx.store.getJob(args.job_id) : null;
  if (args.job_id && !existingJob) {
    throw new ApiError(404, "job_not_found", "Job yang akan diperbarui tidak ditemukan.");
  }
  const tipe_aksi = existingJob ? "update_job" : "create_job";

  const { blok_usulan = [], draf_balasan, ...jobArgs } = args;
  // Only the user may record an agreement with the client, so the agent never sets it.
  delete jobArgs.deadline_disepakati;

  if (existingJob && (blok_usulan.length > 0 || draf_balasan)) {
    throw new ApiError(
      400,
      "use_separate_proposals",
      "Untuk job yang sudah ada, pakai propose_schedule_blocks dan propose_client_reply.",
    );
  }

  let conflictReport: Awaited<ReturnType<typeof checkConflictsTool>> | null = null;
  if (blok_usulan.length > 0) {
    const jamBlok = sumBlockHours(blok_usulan);
    if (args.jam_estimasi && jamBlok < args.jam_estimasi) {
      throw new ApiError(
        400,
        "insufficient_blocks",
        `Blok yang diusulkan hanya ${jamBlok} jam dari estimasi ${args.jam_estimasi} jam. Jelaskan kekurangannya dan usulkan job tanpa blok.`,
      );
    }
    conflictReport = await checkConflictsTool({ blok: blok_usulan }, ctx);
  }

  const analysis = await findLatestAnalysis(ctx);
  const payload: Record<string, unknown> = {
    ...jobArgs,
    kontak_klien: args.kontak_klien ?? existingJob?.kontak_klien ?? "",
    status:
      args.status ??
      (existingJob && existingJob.status !== "brief" ? existingJob.status : "negosiasi"),
    ...(analysis ? { brief_analysis: analysis } : {}),
  };
  const bundle: Record<string, unknown> = existingJob
    ? {}
    : {
        ...(blok_usulan.length > 0 ? { blok_usulan } : {}),
        ...(draf_balasan ? { draf_balasan } : {}),
      };

  const pratinjau = {
    sebelum: existingJob
      ? {
          klien: existingJob.klien,
          kontak_klien: existingJob.kontak_klien,
          judul: existingJob.judul,
          status: existingJob.status,
          jam_estimasi: existingJob.jam_estimasi,
          harga_min: existingJob.harga_min,
          harga_maks: existingJob.harga_maks,
          harga_final: existingJob.harga_final,
          deadline_klien: existingJob.deadline_klien,
          deadline_disepakati: existingJob.deadline_disepakati,
        }
      : null,
    sesudah: {
      klien: args.klien,
      kontak_klien: payload.kontak_klien,
      judul: args.judul,
      status: payload.status,
      jam_estimasi: args.jam_estimasi ?? existingJob?.jam_estimasi ?? null,
      harga_min: args.harga_min ?? existingJob?.harga_min ?? null,
      harga_maks: args.harga_maks ?? existingJob?.harga_maks ?? null,
      harga_final: args.harga_final ?? existingJob?.harga_final ?? null,
      deadline_klien: args.deadline_klien ?? existingJob?.deadline_klien ?? null,
      deadline_disepakati: existingJob?.deadline_disepakati ?? null,
    },
    ...bundle,
    ...(conflictReport
      ? {
          ada_bentrok: conflictReport.ada_bentrok,
          bentrok: conflictReport.bentrok,
          perkiraan_selesai: blok_usulan[blok_usulan.length - 1].selesai,
        }
      : {}),
  };

  return ctx.store.createPendingAction({
    run_id: ctx.runId,
    tipe_aksi,
    payload: { ...payload, ...bundle },
    pratinjau,
  });
}

export async function proposeScheduleBlocksTool(
  args: z.infer<typeof proposeScheduleBlocksSchema>,
  ctx: ToolContext,
) {
  const job = await ctx.store.getJob(args.job_id);
  if (!job) {
    throw new ApiError(404, "job_not_found", "Job tidak ditemukan untuk penjadwalan.");
  }

  const conflictReport = await checkConflictsTool(
    { blok: args.blok, ignore_job_id: args.job_id },
    ctx,
  );

  const pratinjau = {
    job_id: job.id,
    judul_job: job.judul,
    sebelum: [],
    sesudah: args.blok,
    ada_bentrok: conflictReport.ada_bentrok,
    bentrok: conflictReport.bentrok,
  };

  return ctx.store.createPendingAction({
    run_id: ctx.runId,
    tipe_aksi: "schedule_blocks",
    payload: args as Record<string, unknown>,
    pratinjau,
  });
}

export async function proposeClientReplyTool(
  args: z.infer<typeof proposeClientReplySchema>,
  ctx: ToolContext,
) {
  const job = await ctx.store.getJob(args.job_id);
  if (!job) {
    throw new ApiError(404, "job_not_found", "Job tidak ditemukan untuk draf balasan.");
  }

  const pratinjau = {
    job_id: job.id,
    klien: job.klien,
    judul_job: job.judul,
    sebelum: null,
    sesudah: { isi: args.isi, status: "draf" },
  };

  return ctx.store.createPendingAction({
    run_id: ctx.runId,
    tipe_aksi: "client_reply",
    payload: args as Record<string, unknown>,
    pratinjau,
  });
}
