import type { z } from "zod";
import type {
  calculatePriceSchema,
  checkConflictsSchema,
  findFreeSlotsSchema,
} from "@/lib/agent/schemas";
import type { ToolContext } from "@/lib/agent/tools/types";
import { estimatePrice } from "@/lib/pricing/estimate";
import { checkConflicts } from "@/lib/scheduling/conflicts";
import { findFreeSlots } from "@/lib/scheduling/freeSlots";
import {
  addDaysToYmd,
  DEFAULT_TIMEZONE,
  formatDateYmdInZone,
} from "@/lib/utils/time";

async function loadSchedulingContext(ctx: ToolContext) {
  const [profile, classSchedules, blockedDates, jobBlocks] = await Promise.all([
    ctx.store.getOrCreateProfile(),
    ctx.store.listClassSchedules(),
    ctx.store.listBlockedDates(),
    ctx.store.listJobBlocks({ statuses: ["aktif"] }),
  ]);

  return { profile, classSchedules, blockedDates, jobBlocks };
}

export async function calculatePriceTool(
  args: z.infer<typeof calculatePriceSchema>,
  ctx: ToolContext,
) {
  const profile = await ctx.store.getOrCreateProfile();
  return estimatePrice({
    jam_estimasi: args.jam_estimasi,
    tarif_per_jam: Number(profile.tarif_per_jam),
    kompleksitas: args.kompleksitas as 1 | 2 | 3 | 4 | 5,
    persen_kilat: Number(profile.persen_kilat),
    revisi_termasuk: args.revisi_termasuk,
    kilat: args.kilat,
  });
}

export async function findFreeSlotsTool(
  args: z.infer<typeof findFreeSlotsSchema>,
  ctx: ToolContext,
) {
  const { profile, classSchedules, blockedDates, jobBlocks } =
    await loadSchedulingContext(ctx);

  const timeZone = profile.zona_waktu || DEFAULT_TIMEZONE;
  const todayYmd = formatDateYmdInZone(new Date(), timeZone);
  const startYmd = args.tanggal_mulai ?? addDaysToYmd(todayYmd, 1);
  const endYmd = args.tanggal_batas ?? addDaysToYmd(startYmd, 30);

  return findFreeSlots({
    jam_estimasi: args.jam_estimasi,
    tanggal_mulai: startYmd,
    tanggal_batas: endYmd,
    jam_kerja_mulai: profile.jam_kerja_mulai,
    jam_kerja_selesai: profile.jam_kerja_selesai,
    max_jam_per_hari: Number(profile.max_jam_per_hari),
    jeda_menit: Number(profile.jeda_menit),
    zona_waktu: timeZone,
    cadangan_persen: args.cadangan_persen,
    class_schedules: classSchedules,
    blocked_dates: blockedDates,
    job_blocks: jobBlocks,
    ignore_job_id: args.ignore_job_id,
  });
}

export async function checkConflictsTool(
  args: z.infer<typeof checkConflictsSchema>,
  ctx: ToolContext,
) {
  const { profile, classSchedules, blockedDates, jobBlocks } =
    await loadSchedulingContext(ctx);

  const conflicts = checkConflicts({
    blok_usulan: args.blok,
    class_schedules: classSchedules,
    blocked_dates: blockedDates,
    job_blocks: jobBlocks,
    jeda_menit: Number(profile.jeda_menit),
    zona_waktu: profile.zona_waktu || DEFAULT_TIMEZONE,
    ignore_job_id: args.ignore_job_id,
  });

  return {
    ada_bentrok: conflicts.length > 0,
    jumlah_bentrok: conflicts.length,
    bentrok: conflicts,
  };
}
