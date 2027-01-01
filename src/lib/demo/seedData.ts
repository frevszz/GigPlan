import type { SupabaseClient } from "@supabase/supabase-js";
import { buildDemoDataset } from "@/lib/store/localSeed";
import { ApiError } from "@/lib/utils/http";

export async function resetDemoUserData(
  adminSupabase: SupabaseClient,
  userId: string,
) {
  const deleteTables = [
    "chat_messages",
    "chat_threads",
    "client_drafts",
    "pending_actions",
    "agent_steps",
    "agent_runs",
    "job_blocks",
    "jobs",
    "blocked_dates",
    "class_schedules",
  ] as const;

  for (const table of deleteTables) {
    const { error } = await adminSupabase
      .from(table)
      .delete()
      .eq("user_id", userId);
    if (error) {
      throw new ApiError(500, "reset_failed", `Gagal membersihkan tabel ${table}.`);
    }
  }

  const demo = buildDemoDataset(userId);

  const { error: profileErr } = await adminSupabase
    .from("profiles")
    .upsert(demo.profile);
  if (profileErr) {
    throw new ApiError(500, "reset_failed", "Gagal mengatur ulang profil demo.");
  }

  const inserts: Array<{ table: string; rows: unknown[] }> = [
    { table: "class_schedules", rows: demo.class_schedules },
    { table: "blocked_dates", rows: demo.blocked_dates },
    { table: "jobs", rows: demo.jobs },
    { table: "job_blocks", rows: demo.job_blocks },
    { table: "agent_runs", rows: demo.agent_runs },
    { table: "agent_steps", rows: demo.agent_steps },
    { table: "pending_actions", rows: demo.pending_actions },
    { table: "chat_threads", rows: demo.chat_threads },
    { table: "chat_messages", rows: demo.chat_messages },
  ];

  for (const item of inserts) {
    if (item.rows.length === 0) continue;
    const { error } = await adminSupabase.from(item.table).insert(item.rows);
    if (error) {
      throw new ApiError(500, "reset_failed", `Gagal menanam data demo ke ${item.table}.`);
    }
  }

  return { reset: true, user_id: userId };
}
