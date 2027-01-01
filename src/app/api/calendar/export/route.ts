import type { CalendarEventItem } from "@/types";
import { generateIcsCalendar } from "@/lib/calendar/ics";
import { expandClassSchedules } from "@/lib/calendar/recurrence";
import { calendarQuerySchema } from "@/lib/schemas/api";
import { getRequestStore } from "@/lib/store";
import { handleApiError } from "@/lib/utils/http";
import {
  addDaysToYmd,
  combineDateAndTime,
  DEFAULT_TIMEZONE,
  formatDateYmdInZone,
} from "@/lib/utils/time";

export async function GET(request: Request) {
  try {
    const store = await getRequestStore();
    const profile = await store.getOrCreateProfile();
    const timeZone = profile.zona_waktu || DEFAULT_TIMEZONE;

    const { searchParams } = new URL(request.url);
    const todayYmd = formatDateYmdInZone(new Date(), timeZone);
    const parsedQuery = calendarQuerySchema.parse({
      from: searchParams.get("from") ?? todayYmd,
      to: searchParams.get("to") ?? addDaysToYmd(todayYmd, 30),
    });

    const fromIso = combineDateAndTime(parsedQuery.from, "00:00", timeZone).toISOString();
    const toIso = combineDateAndTime(parsedQuery.to, "23:59", timeZone).toISOString();

    const [classSchedules, jobBlocks, jobs] = await Promise.all([
      store.listClassSchedules({
        fromYmd: parsedQuery.from,
        toYmd: parsedQuery.to,
      }),
      store.listJobBlocks({ statuses: ["aktif"], fromIso, toIso }),
      store.listJobs(),
    ]);

    const jobById = new Map(
      jobs.map((j) => [j.id, { judul: j.judul, klien: j.klien }]),
    );

    const events: CalendarEventItem[] = [
      ...expandClassSchedules(
        classSchedules,
        parsedQuery.from,
        parsedQuery.to,
        timeZone,
      ),
    ];

    for (const jb of jobBlocks) {
      const jobInfo = jobById.get(jb.job_id);
      events.push({
        id: `job_block:${jb.id}`,
        judul: jobInfo ? `[Job] ${jobInfo.judul}` : "[Job] Freelance",
        jenis: "job",
        mulai: jb.mulai,
        selesai: jb.selesai,
        meta: {
          deskripsi: jobInfo
            ? `Klien: ${jobInfo.klien} | Dijadwalkan lewat GigPlan`
            : "Blok kerja GigPlan",
        },
      });
    }

    const icsContent = generateIcsCalendar(events, "GigPlan - Jadwal Kuliah & Job");

    return new Response(icsContent, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'attachment; filename="gigplan-schedule.ics"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
