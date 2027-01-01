import { NextResponse } from "next/server";
import {
  proposeClientReplySchema,
  proposeCreateJobSchema,
  proposeScheduleBlocksSchema,
  timeBlockSchema,
} from "@/lib/agent/schemas";
import { checkConflictsTool } from "@/lib/agent/tools/computeTools";
import { approvalDecisionSchema, uuidParamSchema } from "@/lib/schemas/api";
import { getRequestStore } from "@/lib/store";
import { ApiError, handleApiError, ok, readJsonBody } from "@/lib/utils/http";
import { z } from "zod";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const optionalBlocksSchema = z.array(timeBlockSchema).optional();

export async function POST(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    uuidParamSchema.parse(id);

    const store = await getRequestStore();
    const body = await readJsonBody(request);
    const decision = approvalDecisionSchema.parse(body);

    const action = await store.getPendingAction(id);
    if (!action) {
      throw new ApiError(404, "not_found", "Usulan persetujuan tidak ditemukan.");
    }
    if (action.status !== "menunggu") {
      throw new ApiError(
        409,
        "already_decided",
        `Usulan sudah diputuskan sebelumnya dengan status '${action.status}'.`,
      );
    }

    const nowIso = new Date().toISOString();

    if (decision.keputusan === "tolak") {
      const rejected = await store.claimPendingAction(id, {
        status: "ditolak",
        alasan: decision.alasan ?? null,
        diputuskan_pada: nowIso,
      });
      if (!rejected) {
        throw new ApiError(409, "already_decided", "Usulan sudah diproses sebelumnya.");
      }
      return ok({
        action: rejected,
        executed_result: null,
        needs_agent_revision: true,
        revision_feedback: decision.alasan,
      });
    }

    const effectivePayload: Record<string, unknown> =
      decision.keputusan === "ubah"
        ? { ...action.payload, ...decision.payload_ubah }
        : action.payload;

    // Re-check schedule conflicts right before approval because calendar may have changed.
    if (action.tipe_aksi === "schedule_blocks") {
      const parsedBlocks = proposeScheduleBlocksSchema.parse(effectivePayload);
      const conflictReport = await checkConflictsTool(
        { blok: parsedBlocks.blok, ignore_job_id: parsedBlocks.job_id },
        { userId: store.userId, runId: action.run_id, store },
      );

      if (conflictReport.ada_bentrok) {
        return NextResponse.json(
          {
            error: {
              code: "schedule_conflict",
              message:
                "Jadwal berubah sejak usulan dibuat dan kini bentrok dengan jadwal lain.",
              conflicts: conflictReport.bentrok,
            },
          },
          { status: 409 },
        );
      }
    } else if (action.tipe_aksi === "create_job" && effectivePayload.blok_usulan) {
      const parsedExtraBlocks = optionalBlocksSchema.parse(
        effectivePayload.blok_usulan,
      );
      if (parsedExtraBlocks && parsedExtraBlocks.length > 0) {
        const conflictReport = await checkConflictsTool(
          { blok: parsedExtraBlocks },
          { userId: store.userId, runId: action.run_id, store },
        );
        if (conflictReport.ada_bentrok) {
          return NextResponse.json(
            {
              error: {
                code: "schedule_conflict",
                message:
                  "Blok jadwal usulan pada job baru bentrok dengan jadwal terbaru.",
                conflicts: conflictReport.bentrok,
              },
            },
            { status: 409 },
          );
        }
      }
    }

    const nextStatus = decision.keputusan === "ubah" ? "diubah" : "disetujui";
    const claimed = await store.claimPendingAction(id, {
      status: nextStatus,
      payload: effectivePayload,
      alasan: decision.alasan ?? null,
      diputuskan_pada: nowIso,
    });
    if (!claimed) {
      throw new ApiError(409, "already_decided", "Usulan sedang atau sudah diproses.");
    }

    let executedResult: unknown = null;
    try {
      if (action.tipe_aksi === "create_job" || action.tipe_aksi === "update_job") {
        const parsedJob = proposeCreateJobSchema.parse(effectivePayload);
        const { job_id, ...jobFields } = parsedJob;

        if (action.tipe_aksi === "update_job" && job_id) {
          const updatedJob = await store.updateJob(job_id, jobFields);
          if (!updatedJob) {
            throw new ApiError(404, "job_not_found", "Job tidak ditemukan.");
          }
          executedResult = updatedJob;
        } else {
          const createdJob = await store.createJob(jobFields);
          const extraBlocks = optionalBlocksSchema.parse(
            effectivePayload.blok_usulan,
          );
          const savedBlocks =
            extraBlocks && extraBlocks.length > 0
              ? await store.createJobBlocks(
                  extraBlocks.map((b) => ({
                    job_id: createdJob.id,
                    mulai: b.mulai,
                    selesai: b.selesai,
                    status: "aktif",
                  })),
                )
              : [];

          const draftBody =
            typeof effectivePayload.draf_balasan === "string" &&
            effectivePayload.draf_balasan.trim().length > 0
              ? await store.createClientDraft({
                  job_id: createdJob.id,
                  isi: effectivePayload.draf_balasan.trim(),
                  status: "disetujui",
                })
              : null;

          await store.updateAgentRun(action.run_id, { job_id: createdJob.id });
          executedResult = {
            job: createdJob,
            job_blocks: savedBlocks,
            client_draft: draftBody,
          };
        }
      } else if (action.tipe_aksi === "schedule_blocks") {
        const parsedBlocks = proposeScheduleBlocksSchema.parse(effectivePayload);
        const insertedBlocks = await store.createJobBlocks(
          parsedBlocks.blok.map((b) => ({
            job_id: parsedBlocks.job_id,
            mulai: b.mulai,
            selesai: b.selesai,
            status: "aktif",
          })),
        );
        await store.updateJob(parsedBlocks.job_id, { status: "dikerjakan" });
        executedResult = insertedBlocks;
      } else if (action.tipe_aksi === "client_reply") {
        const parsedReply = proposeClientReplySchema.parse(effectivePayload);
        const insertedDraft = await store.createClientDraft({
          job_id: parsedReply.job_id,
          isi: parsedReply.isi,
          status: "disetujui",
        });
        executedResult = insertedDraft;
      }
    } catch (execError) {
      await store.revertPendingActionToWaiting(id);
      throw execError;
    }

    const remaining = await store.listPendingActions({
      runIds: [action.run_id],
      status: "menunggu",
    });
    if (remaining.length === 0) {
      await store.updateAgentRun(action.run_id, { status: "selesai" });
    }

    return ok({
      action: claimed,
      executed_result: executedResult,
      needs_agent_revision: false,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
