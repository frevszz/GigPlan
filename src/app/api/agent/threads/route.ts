import { createChatThreadSchema } from "@/lib/schemas/api";
import { getRequestStore } from "@/lib/store";
import { created, handleApiError, ok, readJsonBody } from "@/lib/utils/http";

export async function GET() {
  try {
    const store = await getRequestStore();
    const [threads, jobs] = await Promise.all([
      store.listChatThreads(),
      store.listJobs(),
    ]);

    const jobById = new Map(jobs.map((j) => [j.id, j]));
    const enriched = threads.map((t) => {
      const job = t.job_id ? jobById.get(t.job_id) : undefined;
      return {
        ...t,
        job_klien: job?.klien ?? null,
        job_status: job?.status ?? null,
      };
    });

    return ok(enriched);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const store = await getRequestStore();
    const body = await readJsonBody(request);
    const parsed = createChatThreadSchema.parse(body);

    const thread = await store.createChatThread({
      job_id: parsed.job_id ?? null,
      judul: parsed.judul,
    });

    return created(thread, `/api/agent/threads/${thread.id}`);
  } catch (error) {
    return handleApiError(error);
  }
}
