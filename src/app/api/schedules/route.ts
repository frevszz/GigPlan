import { createClassScheduleSchema } from "@/lib/schemas/api";
import { getRequestStore } from "@/lib/store";
import { created, handleApiError, ok, readJsonBody } from "@/lib/utils/http";

export async function GET() {
  try {
    const store = await getRequestStore();
    const data = await store.listClassSchedules();
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const store = await getRequestStore();
    const body = await readJsonBody(request);
    const parsed = createClassScheduleSchema.parse(body);
    const data = await store.createClassSchedule(parsed);
    return created(data, `/api/schedules/${data.id}`);
  } catch (error) {
    return handleApiError(error);
  }
}
