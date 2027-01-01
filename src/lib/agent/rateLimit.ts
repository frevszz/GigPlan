import type { GigPlanStore } from "@/lib/store/types";
import { ApiError } from "@/lib/utils/http";

export async function enforceAgentRateLimit(
  store: GigPlanStore,
  maxPerMinute: number,
): Promise<void> {
  const count = await store.countRecentAgentRuns(60_000);
  if (count >= maxPerMinute) {
    throw new ApiError(
      429,
      "rate_limit_exceeded",
      `Batas ${maxPerMinute} permintaan agen per menit tercapai. Coba lagi sebentar.`,
    );
  }
}
