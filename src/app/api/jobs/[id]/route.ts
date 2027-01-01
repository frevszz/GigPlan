import { updateJobSchema, uuidParamSchema } from "@/lib/schemas/api";
import { getRequestStore } from "@/lib/store";
import { ApiError, handleApiError, ok, readJsonBody } from "@/lib/utils/http";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    uuidParamSchema.parse(id);

    const store = await getRequestStore();
    const job = await store.getJob(id);
    if (!job) {
      throw new ApiError(404, "not_found", "Job tidak ditemukan.");
    }

    const [jobBlocks, clientDrafts, agentRuns] = await Promise.all([
      store.listJobBlocks({ jobId: id }),
      store.listDraftsByJob(id),
      store.listAgentRunsByJob(id),
    ]);

    const runIds = agentRuns.map((r) => r.id);
    const pendingActions =
      runIds.length > 0 ? await store.listPendingActions({ runIds }) : [];

    return ok({
      job,
      job_blocks: jobBlocks,
      client_drafts: clientDrafts,
      agent_runs: agentRuns,
      pending_actions: pendingActions,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    uuidParamSchema.parse(id);

    const store = await getRequestStore();
    const body = await readJsonBody(request);
    const parsed = updateJobSchema.parse(body);

    const existing = await store.getJob(id);
    if (!existing) {
      throw new ApiError(404, "not_found", "Job tidak ditemukan.");
    }

    const nextMin =
      parsed.harga_min !== undefined ? parsed.harga_min : existing.harga_min;
    const nextMax =
      parsed.harga_maks !== undefined ? parsed.harga_maks : existing.harga_maks;
    if (nextMin != null && nextMax != null && nextMax < nextMin) {
      throw new ApiError(422, "validation_error", "harga_maks harus >= harga_min.");
    }

    const updated = await store.updateJob(id, parsed);
    if (!updated) {
      throw new ApiError(404, "not_found", "Job tidak ditemukan.");
    }
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    uuidParamSchema.parse(id);

    const store = await getRequestStore();
    const deleted = await store.deleteJob(id);
    if (!deleted) {
      throw new ApiError(404, "not_found", "Job tidak ditemukan.");
    }
    return ok({ deleted: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
