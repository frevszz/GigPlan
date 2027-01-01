import { uuidParamSchema } from "@/lib/schemas/api";
import { getRequestStore } from "@/lib/store";
import { ApiError, handleApiError, ok } from "@/lib/utils/http";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    uuidParamSchema.parse(id);

    const store = await getRequestStore();
    const run = await store.getAgentRun(id);
    if (!run) {
      throw new ApiError(404, "not_found", "Eksekusi agen tidak ditemukan.");
    }

    const [steps, pendingActions] = await Promise.all([
      store.listAgentSteps(id),
      store.listPendingActions({ runIds: [id] }),
    ]);

    return ok({
      run,
      steps,
      pending_actions: pendingActions,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
