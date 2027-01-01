import type {
  BlockedDate,
  ClassSchedule,
  ConflictItem,
  JobBlock,
  TimeInterval,
} from "@/types";
import { expandClassSchedules } from "@/lib/calendar/recurrence";
import {
  addDaysToYmd,
  DEFAULT_TIMEZONE,
  enumerateDatesYmd,
  formatDateYmdInZone,
} from "@/lib/utils/time";

export interface CheckConflictsInput {
  blok_usulan: TimeInterval[];
  class_schedules: ClassSchedule[];
  blocked_dates: BlockedDate[];
  job_blocks: JobBlock[];
  jeda_menit: number;
  zona_waktu?: string;
  ignore_job_id?: string;
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function checkConflicts(input: CheckConflictsInput): ConflictItem[] {
  const {
    blok_usulan,
    class_schedules,
    blocked_dates,
    job_blocks,
    jeda_menit,
    zona_waktu = DEFAULT_TIMEZONE,
    ignore_job_id,
  } = input;

  if (blok_usulan.length === 0) return [];

  const bufferMs = Math.max(0, jeda_menit) * 60_000;
  const parsedProposed = blok_usulan.map((blok) => ({
    raw: blok,
    startMs: new Date(blok.mulai).getTime(),
    endMs: new Date(blok.selesai).getTime(),
  }));

  const minMs = Math.min(...parsedProposed.map((b) => b.startMs));
  const maxMs = Math.max(...parsedProposed.map((b) => b.endMs));

  const fromYmd = addDaysToYmd(formatDateYmdInZone(new Date(minMs), zona_waktu), -1);
  const toYmd = addDaysToYmd(formatDateYmdInZone(new Date(maxMs), zona_waktu), 1);

  const classEvents = expandClassSchedules(
    class_schedules,
    fromYmd,
    toYmd,
    zona_waktu,
  ).map((ev) => ({
    id: ev.id,
    judul: ev.judul,
    mulai: ev.mulai,
    selesai: ev.selesai,
    startMs: new Date(ev.mulai).getTime(),
    endMs: new Date(ev.selesai).getTime(),
  }));

  const activeJobBlocks = job_blocks
    .filter(
      (jb) =>
        jb.status === "aktif" &&
        (!ignore_job_id || jb.job_id !== ignore_job_id),
    )
    .map((jb) => ({
      id: jb.id,
      job_id: jb.job_id,
      mulai: jb.mulai,
      selesai: jb.selesai,
      startMs: new Date(jb.mulai).getTime(),
      endMs: new Date(jb.selesai).getTime(),
    }));

  const conflicts: ConflictItem[] = [];

  for (const proposed of parsedProposed) {
    const touchedStartYmd = formatDateYmdInZone(
      new Date(proposed.startMs),
      zona_waktu,
    );
    // Subtract 1ms so a block ending exactly at 00:00 does not mark the next day.
    const touchedEndYmd = formatDateYmdInZone(
      new Date(Math.max(proposed.startMs, proposed.endMs - 1)),
      zona_waktu,
    );
    const touchedDates = enumerateDatesYmd(touchedStartYmd, touchedEndYmd);

    for (const blocked of blocked_dates) {
      if (blocked.faktor_kapasitas > 0) continue;
      const hitsDay = touchedDates.some(
        (d) => d >= blocked.tanggal_mulai && d <= blocked.tanggal_selesai,
      );
      if (hitsDay) {
        conflicts.push({
          jenis: "ujian_atau_libur",
          sumber_id: blocked.id,
          judul: blocked.judul,
          mulai: blocked.tanggal_mulai,
          selesai: blocked.tanggal_selesai,
          blok_usulan: proposed.raw,
        });
      }
    }

    for (const cls of classEvents) {
      if (overlaps(proposed.startMs, proposed.endMs, cls.startMs, cls.endMs)) {
        conflicts.push({
          jenis: "kuliah",
          sumber_id: cls.id,
          judul: cls.judul,
          mulai: cls.mulai,
          selesai: cls.selesai,
          blok_usulan: proposed.raw,
        });
      } else if (
        bufferMs > 0 &&
        overlaps(
          proposed.startMs,
          proposed.endMs,
          cls.startMs - bufferMs,
          cls.endMs + bufferMs,
        )
      ) {
        conflicts.push({
          jenis: "jeda",
          sumber_id: cls.id,
          judul: `Jeda ${jeda_menit} menit sekitar kuliah ${cls.judul}`,
          mulai: cls.mulai,
          selesai: cls.selesai,
          blok_usulan: proposed.raw,
        });
      }
    }

    for (const jb of activeJobBlocks) {
      if (overlaps(proposed.startMs, proposed.endMs, jb.startMs, jb.endMs)) {
        conflicts.push({
          jenis: "job_lain",
          sumber_id: jb.id,
          judul: `Job aktif (${jb.job_id})`,
          mulai: jb.mulai,
          selesai: jb.selesai,
          blok_usulan: proposed.raw,
        });
      } else if (
        bufferMs > 0 &&
        overlaps(
          proposed.startMs,
          proposed.endMs,
          jb.startMs - bufferMs,
          jb.endMs + bufferMs,
        )
      ) {
        conflicts.push({
          jenis: "jeda",
          sumber_id: jb.id,
          judul: `Jeda ${jeda_menit} menit sekitar job aktif (${jb.job_id})`,
          mulai: jb.mulai,
          selesai: jb.selesai,
          blok_usulan: proposed.raw,
        });
      }
    }
  }

  return conflicts;
}
