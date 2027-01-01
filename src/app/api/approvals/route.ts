import { z } from "zod";
import { getRequestStore } from "@/lib/store";
import { handleApiError, ok } from "@/lib/utils/http";

const statusFilterSchema = z.enum([
  "menunggu",
  "disetujui",
  "ditolak",
  "diubah",
]);

export async function GET(request: Request) {
  try {
    const store = await getRequestStore();
    const { searchParams } = new URL(request.url);
    const rawStatus = searchParams.get("status") ?? "menunggu";
    const status = statusFilterSchema.parse(rawStatus);

    const actions = await store.listPendingActions({ status });
    return ok(actions);
  } catch (error) {
    return handleApiError(error);
  }
}
