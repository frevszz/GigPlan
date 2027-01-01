import type { AgentRun, AgentStep, PendingAction } from "@/types";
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
    const thread = await store.getChatThread(id);
    if (!thread) {
      throw new ApiError(404, "not_found", "Riwayat obrolan tidak ditemukan.");
    }

    const messages = await store.listChatMessages(id);
    const uniqueRunIds = Array.from(
      new Set(
        messages
          .map((m) => m.run_id)
          .filter((rid): rid is string => Boolean(rid)),
      ),
    );

    const runsById: Record<
      string,
      { run: AgentRun; steps: AgentStep[]; pending_actions: PendingAction[] }
    > = {};

    await Promise.all(
      uniqueRunIds.map(async (runId) => {
        const [run, steps, pendingActions] = await Promise.all([
          store.getAgentRun(runId),
          store.listAgentSteps(runId),
          store.listPendingActions({ runIds: [runId] }),
        ]);
        if (run) {
          runsById[runId] = {
            run,
            steps,
            pending_actions: pendingActions,
          };
        }
      }),
    );

    const linkedJob = thread.job_id ? await store.getJob(thread.job_id) : null;
    const drafts = thread.job_id
      ? await store.listDraftsByJob(thread.job_id)
      : [];

    return ok({
      thread,
      job: linkedJob,
      drafts,
      messages,
      runs_by_id: runsById,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    uuidParamSchema.parse(id);

    const store = await getRequestStore();
    const deleted = await store.deleteChatThread(id);
    if (!deleted) {
      throw new ApiError(404, "not_found", "Riwayat obrolan tidak ditemukan.");
    }
    return ok({ deleted: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
