import type { z } from "zod";
import type {
  calculatePriceSchema,
  checkConflictsSchema,
  findFreeSlotsSchema,
} from "@/lib/agent/schemas";
import type { BlockedDate } from "@/types";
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
  const defaultEndYmd = addDaysToYmd(startYmd, 30);
  const endYmd = args.tanggal_batas ?? defaultEndYmd;

  const excludedDates: BlockedDate[] = (args.tanggal_dikecualikan ?? []).map((ymd) => ({
    id: `dikecualikan:${ymd}`,
    user_id: ctx.userId,
    judul: "Dikecualikan pengguna",
    tipe: "lainnya",
    tanggal_mulai: ymd,
    tanggal_selesai: ymd,
    faktor_kapasitas: 0,
    created_at: "",
  }));

  const slotInput = {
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
    blocked_dates: [...blockedDates, ...excludedDates],
    job_blocks: jobBlocks,
    ignore_job_id: args.ignore_job_id,
  };
  const result = findFreeSlots(slotInput);

  // When the client's date is too close, also report when the full work would fit.
  const extended =
    !result.terpenuhi && endYmd < defaultEndYmd
      ? findFreeSlots({ ...slotInput, tanggal_batas: defaultEndYmd })
      : null;

  return {
    ...result,
    // The last partial block is not a completion date.
    tanggal_selesai_tercepat: result.terpenuhi ? result.tanggal_selesai_tercepat : null,
    jam_kurang: result.terpenuhi
      ? 0
      : Number((result.jam_dengan_cadangan - result.jam_teralokasi).toFixed(2)),
    rentang_dicek: { tanggal_mulai: startYmd, tanggal_batas: endYmd },
    ...(extended?.terpenuhi
      ? {
          alternatif_geser_deadline: {
            tanggal_selesai_tercepat: extended.tanggal_selesai_tercepat,
            blok_usulan: extended.blok_usulan,
          },
        }
      : {}),
  };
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
