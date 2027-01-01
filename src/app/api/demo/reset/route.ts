import { getRequestStore } from "@/lib/store";
import { handleApiError, ok } from "@/lib/utils/http";

export async function POST() {
  try {
    const store = await getRequestStore();
    const result = await store.resetDemo();
    return ok({ ...result, mode: store.mode });
  } catch (error) {
    return handleApiError(error);
  }
}
