import { auth } from "@clerk/nextjs/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getPublicEnv } from "@/lib/utils/env";
import { ApiError } from "@/lib/utils/http";

export interface AuthContext {
  userId: string;
  supabase: SupabaseClient;
}

export async function createServerSupabaseClient(): Promise<SupabaseClient> {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } =
    getPublicEnv();
  const session = await auth();

  return createClient(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    accessToken: async () => (await session.getToken()) ?? null,
  });
}

export async function requireAuthContext(): Promise<AuthContext> {
  const session = await auth();
  if (!session.userId) {
    throw new ApiError(401, "unauthorized", "Autentikasi diperlukan.");
  }

  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } =
    getPublicEnv();

  const supabase = createClient(
    NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      accessToken: async () => (await session.getToken()) ?? null,
    },
  );

  return { userId: session.userId, supabase };
}
