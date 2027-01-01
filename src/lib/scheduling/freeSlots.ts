import type {
  BlockedDate,
  ClassSchedule,
  FreeSlotsResult,
  JobBlock,
  TimeInterval,
} from "@/types";
import { expandClassSchedules } from "@/lib/calendar/recurrence";
import {
  combineDateAndTime,
  DEFAULT_TIMEZONE,
  enumerateDatesYmd,
  formatIsoInZone,
} from "@/lib/utils/time";

export interface FindFreeSlotsInput {
  jam_estimasi: number;
  tanggal_mulai: string;
  tanggal_batas: string;
  jam_kerja_mulai: string;
  jam_kerja_selesai: string;
  max_jam_per_hari: number;
  jeda_menit: number;
  zona_waktu?: string;
  cadangan_persen?: number;
  class_schedules: ClassSchedule[];
  blocked_dates: BlockedDate[];
  job_blocks: JobBlock[];
  ignore_job_id?: string;
}

interface MsRange {
  start: number;
  end: number;
}

const MIN_CHUNK_MS = 30 * 60_000;

function mergeRanges(ranges: MsRange[]): MsRange[] {
  if (ranges.length === 0) return [];
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  const merged: MsRange[] = [{ ...sorted[0] }];

  for (let i = 1; i < sorted.length; i += 1) {
    const curr = sorted[i];
    const last = merged[merged.length - 1];
    if (curr.start <= last.end) {
      last.end = Math.max(last.end, curr.end);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

function subtractBusy(window: MsRange, busy: MsRange[]): MsRange[] {
  const free: MsRange[] = [];
  let cursor = window.start;

  for (const b of busy) {
    if (b.end <= cursor) continue;
    if (b.start >= window.end) break;
    if (b.start > cursor) {
      free.push({ start: cursor, end: Math.min(b.start, window.end) });
    }
    cursor = Math.max(cursor, b.end);
    if (cursor >= window.end) break;
  }

  if (cursor < window.end) {
    free.push({ start: cursor, end: window.end });
  }
  return free;
}

function getDailyCapacityFactor(dateYmd: string, blockedDates: BlockedDate[]): number {
  let factor = 1;
  for (const b of blockedDates) {
    if (dateYmd >= b.tanggal_mulai && dateYmd <= b.tanggal_selesai) {
      factor = Math.min(factor, b.faktor_kapasitas);
    }
  }
  return Math.max(0, Math.min(1, factor));
}

export function findFreeSlots(input: FindFreeSlotsInput): FreeSlotsResult {
  const {
    jam_estimasi,
    tanggal_mulai,
    tanggal_batas,
    jam_kerja_mulai,
    jam_kerja_selesai,
    max_jam_per_hari,
    jeda_menit,
    zona_waktu = DEFAULT_TIMEZONE,
    cadangan_persen = 20,
    class_schedules,
    blocked_dates,
    job_blocks,
    ignore_job_id,
  } = input;

  if (jam_estimasi <= 0) {
    throw new Error("jam_estimasi harus lebih besar dari 0");
  }

  const jam_dengan_cadangan = Number(
    (jam_estimasi * (1 + cadangan_persen / 100)).toFixed(2),
  );
  let remainingMs = Math.round(jam_dengan_cadangan * 3_600_000);
  const bufferMs = Math.max(0, jeda_menit) * 60_000;

  const days = enumerateDatesYmd(tanggal_mulai, tanggal_batas);
  const expandedClasses = expandClassSchedules(
    class_schedules,
    tanggal_mulai,
    tanggal_batas,
    zona_waktu,
  ).map((ev) => ({
    start: new Date(ev.mulai).getTime(),
    end: new Date(ev.selesai).getTime(),
  }));

  const activeJobs = job_blocks
    .filter(
      (jb) =>
        jb.status === "aktif" &&
        (!ignore_job_id || jb.job_id !== ignore_job_id),
    )
    .map((jb) => ({
      start: new Date(jb.mulai).getTime(),
      end: new Date(jb.selesai).getTime(),
    }));

  const allBusyBuffered = mergeRanges(
    [...expandedClasses, ...activeJobs].map((r) => ({
      start: r.start - bufferMs,
      end: r.end + bufferMs,
    })),
  );

  const blok_usulan: TimeInterval[] = [];
  let hari_terpakai = 0;

  for (const dateYmd of days) {
    if (remainingMs <= 0) break;

    const factor = getDailyCapacityFactor(dateYmd, blocked_dates);
    if (factor <= 0) continue;

    const workStart = combineDateAndTime(dateYmd, jam_kerja_mulai, zona_waktu).getTime();
    const workEnd = combineDateAndTime(dateYmd, jam_kerja_selesai, zona_waktu).getTime();
    if (workEnd <= workStart) continue;

    // Existing active job hours already spent on this day count against max_jam_per_hari.
    const existingJobMsToday = activeJobs.reduce((sum, jb) => {
      const s = Math.max(jb.start, workStart);
      const e = Math.min(jb.end, workEnd);
      return e > s ? sum + (e - s) : sum;
    }, 0);

    const maxDailyMs = Math.round(max_jam_per_hari * factor * 3_600_000);
    let dayAllowanceMs = Math.max(0, maxDailyMs - existingJobMsToday);
    if (dayAllowanceMs <= 0) continue;

    const freeGaps = subtractBusy({ start: workStart, end: workEnd }, allBusyBuffered);
    let usedToday = false;

    for (const gap of freeGaps) {
      if (remainingMs <= 0 || dayAllowanceMs <= 0) break;
      const gapLen = gap.end - gap.start;
      const allocMs = Math.min(gapLen, remainingMs, dayAllowanceMs);

      if (allocMs < MIN_CHUNK_MS && allocMs < remainingMs) continue;

      blok_usulan.push({
        mulai: formatIsoInZone(new Date(gap.start), zona_waktu),
        selesai: formatIsoInZone(new Date(gap.start + allocMs), zona_waktu),
      });

      remainingMs -= allocMs;
      dayAllowanceMs -= allocMs;
      usedToday = true;
    }

    if (usedToday) {
      hari_terpakai += 1;
    }
  }

  const allocatedMs = Math.round(jam_dengan_cadangan * 3_600_000) - remainingMs;
  const jam_teralokasi = Number((allocatedMs / 3_600_000).toFixed(2));
  const terpenuhi = remainingMs <= 0;
  const tanggal_selesai_tercepat =
    blok_usulan.length > 0 ? blok_usulan[blok_usulan.length - 1].selesai : null;

  return {
    jam_diminta: jam_estimasi,
    jam_dengan_cadangan,
    cadangan_persen,
    jam_teralokasi,
    terpenuhi,
    blok_usulan,
    tanggal_selesai_tercepat,
    hari_terpakai,
  };
}
