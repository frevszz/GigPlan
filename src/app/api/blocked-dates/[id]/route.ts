import { updateBlockedDateSchema, uuidParamSchema } from "@/lib/schemas/api";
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
    const parsed = updateBlockedDateSchema.parse(body);

    const existing = await store.getBlockedDate(id);
    if (!existing) {
      throw new ApiError(404, "not_found", "Tanggal ujian/libur tidak ditemukan.");
    }

    const nextStart = parsed.tanggal_mulai ?? existing.tanggal_mulai;
    const nextEnd = parsed.tanggal_selesai ?? existing.tanggal_selesai;
    if (nextEnd < nextStart) {
      throw new ApiError(422, "validation_error", "tanggal_selesai harus >= tanggal_mulai.");
    }

    const updated = await store.updateBlockedDate(id, parsed);
    if (!updated) {
      throw new ApiError(404, "not_found", "Tanggal ujian/libur tidak ditemukan.");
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
    const deleted = await store.deleteBlockedDate(id);
    if (!deleted) {
      throw new ApiError(404, "not_found", "Tanggal ujian/libur tidak ditemukan.");
    }
    return ok({ deleted: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
