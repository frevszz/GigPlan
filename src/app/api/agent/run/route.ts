import { runAgent } from "@/lib/agent/loop";
import { agentRunRequestSchema } from "@/lib/schemas/api";
import { getRequestStore } from "@/lib/store";
import { created, handleApiError, readJsonBody } from "@/lib/utils/http";

export async function POST(request: Request) {
  try {
    const store = await getRequestStore();
    const body = await readJsonBody(request);
    const parsed = agentRunRequestSchema.parse(body);

    const outcome = await runAgent({
      store,
      input: parsed.input,
      jobId: parsed.job_id ?? null,
      threadId: parsed.thread_id ?? null,
      feedback: parsed.feedback,
    });

    return created(outcome, `/api/agent/runs/${outcome.run.id}`);
  } catch (error) {
    return handleApiError(error);
  }
}
