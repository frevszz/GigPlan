import { updateProfileSchema } from "@/lib/schemas/api";
import { getRequestStore } from "@/lib/store";
import { getIntegrationStatus } from "@/lib/utils/env";
import { ApiError, handleApiError, ok, readJsonBody } from "@/lib/utils/http";

export async function GET() {
  try {
    const store = await getRequestStore();
    const profile = await store.getOrCreateProfile();
    return ok(profile, { integrations: getIntegrationStatus() });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    const store = await getRequestStore();
    const body = await readJsonBody(request);
    const parsed = updateProfileSchema.parse(body);

    const existing = await store.getOrCreateProfile();
    const nextStart = parsed.jam_kerja_mulai ?? existing.jam_kerja_mulai;
    const nextEnd = parsed.jam_kerja_selesai ?? existing.jam_kerja_selesai;
    if (nextEnd <= nextStart) {
      throw new ApiError(
        422,
        "validation_error",
        "jam_kerja_selesai harus lebih besar dari jam_kerja_mulai.",
      );
    }

    const updated = await store.updateProfile(parsed);
    return ok(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
