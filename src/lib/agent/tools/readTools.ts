import type { z } from "zod";
import type {
  getActiveJobsSchema,
  getClassScheduleSchema,
  getUserSettingsSchema,
} from "@/lib/agent/schemas";
import type { ToolContext } from "@/lib/agent/tools/types";
import { expandClassSchedules } from "@/lib/calendar/recurrence";
import { combineDateAndTime, DEFAULT_TIMEZONE } from "@/lib/utils/time";

export async function getUserSettingsTool(
  _args: z.infer<typeof getUserSettingsSchema>,
  ctx: ToolContext,
) {
  return ctx.store.getOrCreateProfile();
}

export async function getClassScheduleTool(
  args: z.infer<typeof getClassScheduleSchema>,
  ctx: ToolContext,
) {
  const profile = await ctx.store.getOrCreateProfile();
  const timeZone = profile.zona_waktu || DEFAULT_TIMEZONE;

  const [classSchedules, blockedDates] = await Promise.all([
    ctx.store.listClassSchedules({
      fromYmd: args.tanggal_mulai,
      toYmd: args.tanggal_selesai,
    }),
    ctx.store.listBlockedDates({
      fromYmd: args.tanggal_mulai,
      toYmd: args.tanggal_selesai,
    }),
  ]);

  const kuliahTerjadwal = expandClassSchedules(
    classSchedules,
    args.tanggal_mulai,
    args.tanggal_selesai,
    timeZone,
  );

  return {
    zona_waktu: timeZone,
    class_schedules: classSchedules,
    kuliah_terjadwal: kuliahTerjadwal,
    blocked_dates: blockedDates,
  };
}

export async function getActiveJobsTool(
  args: z.infer<typeof getActiveJobsSchema>,
  ctx: ToolContext,
) {
  const profile = await ctx.store.getOrCreateProfile();
  const timeZone = profile.zona_waktu || DEFAULT_TIMEZONE;
  const fromIso = combineDateAndTime(args.tanggal_mulai, "00:00", timeZone).toISOString();
  const toIso = combineDateAndTime(args.tanggal_selesai, "23:59", timeZone).toISOString();

  const [jobs, jobBlocks] = await Promise.all([
    ctx.store.listJobs({ statuses: ["brief", "negosiasi", "dikerjakan"] }),
    ctx.store.listJobBlocks({ statuses: ["aktif"], fromIso, toIso }),
  ]);

  return {
    jobs,
    job_blocks: jobBlocks,
  };
}
