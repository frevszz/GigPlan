import type { GigPlanStore } from "@/lib/store/types";

export interface ToolContext {
  userId: string;
  runId: string;
  store: GigPlanStore;
}
