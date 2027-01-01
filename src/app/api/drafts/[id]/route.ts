import { updateDraftSchema, uuidParamSchema } from "@/lib/schemas/api";
import { getRequestStore } from "@/lib/store";
import { ApiError, handleApiError, ok, readJsonBody } from "@/lib/utils/http";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    uuidParamSchema.parse(id);

    const store = await getRequestStore();
    const body = await readJsonBody(request);
    const parsed = updateDraftSchema.parse(body);

    if (parsed.isi === undefined && parsed.status === undefined) {
      throw new ApiError(422, "validation_error", "Minimal isi atau status harus diberikan.");
    }

    const updated = await store.updateClientDraft(id, parsed);
    if (!updated) {
      throw new ApiError(404, "not_found", "Draf balasan tidak ditemukan.");
    }
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
