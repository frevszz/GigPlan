import type { CalendarEventItem } from "@/types";
import { expandClassSchedules } from "@/lib/calendar/recurrence";
import { calendarQuerySchema } from "@/lib/schemas/api";
import { getRequestStore } from "@/lib/store";
import { handleApiError, ok } from "@/lib/utils/http";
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

    const [classSchedules, blockedDates, jobBlocks, jobs, pendingScheduleActions] =
      await Promise.all([
        store.listClassSchedules({
          fromYmd: parsedQuery.from,
          toYmd: parsedQuery.to,
        }),
        store.listBlockedDates({
          fromYmd: parsedQuery.from,
          toYmd: parsedQuery.to,
        }),
        store.listJobBlocks({
          statuses: ["aktif", "usulan"],
          fromIso,
          toIso,
        }),
        store.listJobs(),
        store.listPendingActions({ status: "menunggu" }),
      ]);

    const jobTitleById = new Map(jobs.map((j) => [j.id, j.judul]));

    const events: CalendarEventItem[] = [
      ...expandClassSchedules(
        classSchedules,
        parsedQuery.from,
        parsedQuery.to,
        timeZone,
      ),
    ];

    for (const blk of blockedDates) {
      events.push({
        id: `blocked:${blk.id}`,
        judul: blk.judul,
        jenis: blk.tipe === "uts" || blk.tipe === "uas" ? "ujian" : "libur",
        mulai: combineDateAndTime(blk.tanggal_mulai, "00:00", timeZone).toISOString(),
        selesai: combineDateAndTime(blk.tanggal_selesai, "23:59", timeZone).toISOString(),
        allDay: true,
        meta: {
          blocked_date_id: blk.id,
          tipe: blk.tipe,
          tanggal_mulai: blk.tanggal_mulai,
          tanggal_selesai: blk.tanggal_selesai,
          faktor_kapasitas: blk.faktor_kapasitas,
        },
      });
    }

    let jamTerisiAktif = 0;
    for (const jb of jobBlocks) {
      const title = jobTitleById.get(jb.job_id) ?? "Job Freelance";
      if (jb.status === "aktif") {
        jamTerisiAktif +=
          (new Date(jb.selesai).getTime() - new Date(jb.mulai).getTime()) /
          3_600_000;
      }
      events.push({
        id: `job_block:${jb.id}`,
        judul: title,
        jenis: jb.status === "usulan" ? "usulan" : "job",
        mulai: jb.mulai,
        selesai: jb.selesai,
        meta: {
          job_block_id: jb.id,
          job_id: jb.job_id,
          status: jb.status,
        },
      });
    }

    for (const action of pendingScheduleActions) {
      const payload = action.payload as {
        job_id?: string;
        judul?: string;
        blok?: Array<{ mulai: string; selesai: string }>;
        blok_usulan?: Array<{ mulai: string; selesai: string }>;
      };
      const proposedList = payload.blok ?? payload.blok_usulan ?? [];
      if (proposedList.length === 0) continue;

      const title =
        (payload.job_id ? jobTitleById.get(payload.job_id) : null) ??
        payload.judul ??
        "Usulan Jadwal Agen";

      for (const [idx, blok] of proposedList.entries()) {
        if (blok.selesai < fromIso || blok.mulai > toIso) continue;
        events.push({
          id: `pending:${action.id}:${idx}`,
          judul: title,
          jenis: "usulan",
          mulai: blok.mulai,
          selesai: blok.selesai,
          meta: {
            pending_action_id: action.id,
            run_id: action.run_id,
            job_id: payload.job_id,
          },
        });
      }
    }

    events.sort((a, b) => a.mulai.localeCompare(b.mulai));

    return ok(events, {
      from: parsedQuery.from,
      to: parsedQuery.to,
      zona_waktu: timeZone,
      jam_terisi_aktif: Number(jamTerisiAktif.toFixed(2)),
      max_jam_per_hari: Number(profile.max_jam_per_hari),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
