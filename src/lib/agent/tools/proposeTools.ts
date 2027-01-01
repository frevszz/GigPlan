import type { z } from "zod";
import type { BriefAnalysis } from "@/types";
import type {
  proposeClientReplySchema,
  proposeCreateJobSchema,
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

  const updated = await ctx.store.updateJob(args.job_id, {
    brief_analysis: analysis,
    jam_estimasi: args.jam_estimasi,
  });

  if (!updated) {
    throw new ApiError(404, "job_not_found", "Job tidak ditemukan untuk menyimpan analisis brief.");
  }

  return {
    id: updated.id,
    judul: updated.judul,
    brief_analysis: updated.brief_analysis,
    jam_estimasi: updated.jam_estimasi,
  };
}

export async function proposeCreateJobTool(
  args: z.infer<typeof proposeCreateJobSchema>,
  ctx: ToolContext,
) {
  const existingJob = args.job_id ? await ctx.store.getJob(args.job_id) : null;
  const tipe_aksi = existingJob ? "update_job" : "create_job";

  const pratinjau = {
    sebelum: existingJob
      ? {
          klien: existingJob.klien,
          kontak_klien: existingJob.kontak_klien,
          judul: existingJob.judul,
          status: existingJob.status,
          harga_min: existingJob.harga_min,
          harga_maks: existingJob.harga_maks,
          harga_final: existingJob.harga_final,
          deadline_disepakati: existingJob.deadline_disepakati,
        }
      : null,
    sesudah: {
      klien: args.klien,
      kontak_klien: args.kontak_klien ?? existingJob?.kontak_klien ?? "",
      judul: args.judul,
      status: args.status,
      jam_estimasi: args.jam_estimasi ?? existingJob?.jam_estimasi ?? null,
      harga_min: args.harga_min ?? existingJob?.harga_min ?? null,
      harga_maks: args.harga_maks ?? existingJob?.harga_maks ?? null,
      harga_final: args.harga_final ?? existingJob?.harga_final ?? null,
      deadline_klien: args.deadline_klien ?? existingJob?.deadline_klien ?? null,
      deadline_disepakati:
        args.deadline_disepakati ?? existingJob?.deadline_disepakati ?? null,
    },
  };

  return ctx.store.createPendingAction({
    run_id: ctx.runId,
    tipe_aksi,
    payload: args as Record<string, unknown>,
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
