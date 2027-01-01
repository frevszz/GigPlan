import { updateClassScheduleSchema, uuidParamSchema } from "@/lib/schemas/api";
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
    const parsed = updateClassScheduleSchema.parse(body);

    const existing = await store.getClassSchedule(id);
    if (!existing) {
      throw new ApiError(404, "not_found", "Jadwal kuliah tidak ditemukan.");
    }

    const nextStart = parsed.jam_mulai ?? existing.jam_mulai;
    const nextEnd = parsed.jam_selesai ?? existing.jam_selesai;
    const nextSemStart =
      parsed.tanggal_mulai_semester ?? existing.tanggal_mulai_semester;
    const nextSemEnd =
      parsed.tanggal_selesai_semester ?? existing.tanggal_selesai_semester;

    if (nextEnd <= nextStart || nextSemEnd < nextSemStart) {
      throw new ApiError(422, "validation_error", "Rentang jam atau semester tidak valid.");
    }

    const updated = await store.updateClassSchedule(id, parsed);
    if (!updated) {
      throw new ApiError(404, "not_found", "Jadwal kuliah tidak ditemukan.");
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
    const deleted = await store.deleteClassSchedule(id);
    if (!deleted) {
      throw new ApiError(404, "not_found", "Jadwal kuliah tidak ditemukan.");
    }
    return ok({ deleted: true, id });
  } catch (error) {
    return handleApiError(error);
  }
}
