import type { CalendarEventItem, ClassSchedule } from "@/types";
import {
  combineDateAndTime,
  DEFAULT_TIMEZONE,
  enumerateDatesYmd,
  getDayOfWeekFromYmd,
} from "@/lib/utils/time";

export function expandClassSchedules(
  schedules: ClassSchedule[],
  fromYmd: string,
  toYmd: string,
  timeZone = DEFAULT_TIMEZONE,
): CalendarEventItem[] {
  const days = enumerateDatesYmd(fromYmd, toYmd);
  const events: CalendarEventItem[] = [];

  for (const dateYmd of days) {
    const weekday = getDayOfWeekFromYmd(dateYmd);

    for (const cls of schedules) {
      if (cls.hari !== weekday) continue;
      if (
        dateYmd < cls.tanggal_mulai_semester ||
        dateYmd > cls.tanggal_selesai_semester
      ) {
        continue;
      }

      const start = combineDateAndTime(dateYmd, cls.jam_mulai, timeZone);
      const end = combineDateAndTime(dateYmd, cls.jam_selesai, timeZone);
      if (end.getTime() <= start.getTime()) continue;

      events.push({
        id: `class:${cls.id}:${dateYmd}`,
        judul: cls.mata_kuliah,
        jenis: "kuliah",
        mulai: start.toISOString(),
        selesai: end.toISOString(),
        meta: {
          class_schedule_id: cls.id,
          hari: cls.hari,
        },
      });
    }
  }

  return events.sort((a, b) => a.mulai.localeCompare(b.mulai));
}
