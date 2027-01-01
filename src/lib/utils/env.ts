import { z } from "zod";
import type { IntegrationStatus } from "@/types";
import { DEFAULT_TIMEZONE } from "@/lib/utils/time";

function isRealValue(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    !trimmed.includes("your-") &&
    !trimmed.includes("replace-with-") &&
    trimmed !== "https://your-project-ref.supabase.co"
  );
}

export function isSupabaseConfigured(): boolean {
  return (
    isRealValue(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    isRealValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

export function isClerkConfigured(): boolean {
  return (
    isRealValue(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) &&
    isRealValue(process.env.CLERK_SECRET_KEY)
  );
}

export function isGeminiConfigured(): boolean {
  return isRealValue(process.env.GEMINI_API_KEY);
}

export function getIntegrationStatus(): IntegrationStatus {
  const supabaseOk = isSupabaseConfigured();
  const clerkOk = isClerkConfigured();
  const geminiOk = isGeminiConfigured();
  return {
    supabase: supabaseOk ? "configured" : "local_fallback",
    clerk: clerkOk ? "configured" : "demo_bypass",
    gemini: geminiOk ? "configured" : "local_agent_fallback",
    storage_mode: supabaseOk && clerkOk ? "supabase" : "local",
  };
}

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

const serverEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().min(1).default("gemini-2.5-flash"),
  GEMINI_MODEL_FALLBACK: z.string().min(1).default("gemini-2.5-flash-lite"),
  CRON_SECRET: z.string().optional(),
  DEMO_USER_IDS: z.string().optional(),
  AGENT_MAX_STEPS: z.coerce.number().int().min(1).max(20).default(8),
  APP_TIMEZONE: z.string().min(1).default(DEFAULT_TIMEZONE),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).max(120).default(10),
});

export function getPublicEnv() {
  return publicEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
}

export function getServerEnv() {
  return serverEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL || "gemini-2.5-flash",
    GEMINI_MODEL_FALLBACK:
      process.env.GEMINI_MODEL_FALLBACK || "gemini-2.5-flash-lite",
    CRON_SECRET: process.env.CRON_SECRET,
    DEMO_USER_IDS: process.env.DEMO_USER_IDS,
    AGENT_MAX_STEPS: process.env.AGENT_MAX_STEPS ?? 8,
    APP_TIMEZONE: process.env.APP_TIMEZONE ?? DEFAULT_TIMEZONE,
    RATE_LIMIT_PER_MINUTE: process.env.RATE_LIMIT_PER_MINUTE ?? 10,
  });
}

export function getDemoUserIds(): string[] {
  const raw = process.env.DEMO_USER_IDS ?? process.env.DEMO_USER_ID ?? "";
  return raw
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}
