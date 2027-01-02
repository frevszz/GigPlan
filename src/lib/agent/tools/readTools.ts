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
  const profile = await ctx.store.getOrCreateProfile();
  return {
    tarif_per_jam: profile.tarif_per_jam,
    jam_kerja_mulai: profile.jam_kerja_mulai,
    jam_kerja_selesai: profile.jam_kerja_selesai,
    max_jam_per_hari: profile.max_jam_per_hari,
    jeda_menit: profile.jeda_menit,
    persen_kilat: profile.persen_kilat,
    zona_waktu: profile.zona_waktu,
  };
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

  // Other clients' names, contacts, and briefs are not needed to plan around their hours.
  return {
    jobs: jobs.map((job) => ({
      id: job.id,
      judul: job.judul,
      status: job.status,
      jam_estimasi: job.jam_estimasi,
      deadline_klien: job.deadline_klien,
      deadline_disepakati: job.deadline_disepakati,
    })),
    job_blocks: jobBlocks,
  };
}
