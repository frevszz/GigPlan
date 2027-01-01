import { createLocalStore } from "@/lib/store/localStore";
import { createSupabaseStore } from "@/lib/store/supabaseStore";
import type { GigPlanStore } from "@/lib/store/types";
import { requireAuthContext } from "@/lib/supabase/server";
import { isClerkConfigured, isSupabaseConfigured } from "@/lib/utils/env";

const LOCAL_DEMO_USER_ID = "user_demo_rani";

export async function getRequestStore(): Promise<GigPlanStore> {
  if (isSupabaseConfigured() && isClerkConfigured()) {
    const { userId, supabase } = await requireAuthContext();
    return createSupabaseStore(supabase, userId);
  }
  return createLocalStore(LOCAL_DEMO_USER_ID);
}
