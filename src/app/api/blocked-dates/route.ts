import { createBlockedDateSchema } from "@/lib/schemas/api";
import { getRequestStore } from "@/lib/store";
import { created, handleApiError, ok, readJsonBody } from "@/lib/utils/http";

export async function GET() {
  try {
    const store = await getRequestStore();
    const data = await store.listBlockedDates();
    return ok(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const store = await getRequestStore();
    const body = await readJsonBody(request);
    const parsed = createBlockedDateSchema.parse(body);
    const data = await store.createBlockedDate(parsed);
    return created(data, `/api/blocked-dates/${data.id}`);
  } catch (error) {
    return handleApiError(error);
  }
}
