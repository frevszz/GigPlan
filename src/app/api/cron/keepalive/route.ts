import crypto from "node:crypto";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { ApiError, handleApiError, ok } from "@/lib/utils/http";

function isAuthorizedCron(authHeader: string | null, secret: string): boolean {
  if (!authHeader?.startsWith("Bearer ")) return false;
  const provided = Buffer.from(authHeader.slice(7));
  const expected = Buffer.from(secret);
  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(provided, expected);
}

export async function GET(request: Request) {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret) {
      throw new ApiError(500, "missing_cron_secret", "CRON_SECRET belum dikonfigurasi.");
    }

    if (!isAuthorizedCron(request.headers.get("authorization"), secret)) {
      throw new ApiError(401, "unauthorized", "Token cron tidak valid.");
    }

    const admin = createAdminSupabaseClient();
    const { error } = await admin.from("profiles").select("id").limit(1);
    if (error) {
      throw new ApiError(503, "db_unreachable", "Query keepalive Supabase gagal.");
    }

    return ok({
      alive: true,
      checked_at: new Date().toISOString(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
