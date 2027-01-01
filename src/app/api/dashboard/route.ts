import type { DashboardSummary, DayCapacitySummary } from "@/types";
import { getRequestStore } from "@/lib/store";
import { getCurrentMondayYmd } from "@/lib/store/localSeed";
import { handleApiError, ok } from "@/lib/utils/http";
import {
  addDaysToYmd,
  combineDateAndTime,
  DEFAULT_TIMEZONE,
  formatDateYmdInZone,
} from "@/lib/utils/time";

const DAY_LABELS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function formatShortDateId(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export async function GET() {
  try {
    const store = await getRequestStore();
    const profile = await store.getOrCreateProfile();
    const tz = profile.zona_waktu || DEFAULT_TIMEZONE;
    const now = new Date();
    const mondayYmd = getCurrentMondayYmd(now, tz);
    const saturdayYmd = addDaysToYmd(mondayYmd, 5);
    const sundayYmd = addDaysToYmd(mondayYmd, 6);

    const fromIso = combineDateAndTime(mondayYmd, "00:00", tz).toISOString();
    const toIso = combineDateAndTime(sundayYmd, "23:59", tz).toISOString();

    const [blockedDates, weekBlocks, allActiveBlocks, activeJobs, pendingActions] =
      await Promise.all([
        store.listBlockedDates({ fromYmd: mondayYmd, toYmd: sundayYmd }),
        store.listJobBlocks({ statuses: ["aktif"], fromIso, toIso }),
        store.listJobBlocks({ statuses: ["aktif"] }),
        store.listJobs({ statuses: ["brief", "negosiasi", "dikerjakan"] }),
        store.listPendingActions({ status: "menunggu" }),
      ]);

    const allBlocked = await store.listBlockedDates();

    let totalBooked = 0;
    let totalCapacity = 0;
    let examDaysCount = 0;
    const days: DayCapacitySummary[] = [];

    for (let i = 0; i < 6; i += 1) {
      const dateYmd = addDaysToYmd(mondayYmd, i);
      const dayNumber = Number(dateYmd.slice(8, 10));

      let factor = 1;
      let examLabel = "";
      for (const b of blockedDates) {
        if (dateYmd >= b.tanggal_mulai && dateYmd <= b.tanggal_selesai) {
          if (b.faktor_kapasitas < factor) {
            factor = b.faktor_kapasitas;
            examLabel = b.tipe.toUpperCase();
          }
        }
      }

      const capHours = Number((Number(profile.max_jam_per_hari) * factor).toFixed(1));
      const bookedHours = Number(
        weekBlocks
          .filter((blk) => formatDateYmdInZone(new Date(blk.mulai), tz) === dateYmd)
          .reduce(
            (sum, blk) =>
              sum +
              (new Date(blk.selesai).getTime() - new Date(blk.mulai).getTime()) /
                3_600_000,
            0,
          )
          .toFixed(1),
      );

      totalBooked += bookedHours;
      totalCapacity += capHours;

      let type: DayCapacitySummary["type"] = "available";
      let detail = "";
      if (factor < 1) {
        type = "exam";
        detail = examLabel || "UJIAN";
        examDaysCount += 1;
      } else if (bookedHours > 0) {
        type = "booked";
      }

      days.push({
        date_ymd: dateYmd,
        label: DAY_LABELS[i],
        day_number: dayNumber,
        detail,
        booked_hours: bookedHours,
        capacity_hours: capHours,
        type,
      });
    }

    const remainingHours = Math.max(
      0,
      Number((totalCapacity - totalBooked).toFixed(1)),
    );

    const capacityNote =
      examDaysCount > 0
        ? `Masa ujian/libur mengurangi kapasitas pada ${examDaysCount} hari minggu ini. Sisa ${remainingHours} jam tersedia hingga Sabtu.`
        : `Tersisa ${remainingHours} jam kapasitas kerja dari total ${Number(totalCapacity.toFixed(1))} jam minggu ini.`;

    const jobMap = new Map(activeJobs.map((j) => [j.id, j.judul]));
    const nowIso = now.toISOString();

    const summary: DashboardSummary = {
      mode: store.mode,
      profile,
      week_range: `${formatShortDateId(mondayYmd)}-${formatShortDateId(saturdayYmd)}`,
      total_booked_hours: Number(totalBooked.toFixed(1)),
      total_capacity_hours: Number(totalCapacity.toFixed(1)),
      capacity_note: capacityNote,
      days,
      pending_actions: pendingActions.map((a) => {
        const jobId =
          typeof a.payload?.job_id === "string"
            ? a.payload.job_id
            : typeof a.pratinjau?.job_id === "string"
              ? a.pratinjau.job_id
              : undefined;
        return {
          ...a,
          job_judul:
            (jobId ? jobMap.get(jobId) : undefined) ??
            (typeof a.pratinjau?.judul_job === "string"
              ? a.pratinjau.judul_job
              : undefined) ??
            (typeof a.payload?.judul === "string" ? a.payload.judul : "Usulan Agen"),
        };
      }),
      active_jobs: activeJobs.map((job) => {
        const deadlineYmd = (job.deadline_klien ?? "").slice(0, 10);
        const hitExam = deadlineYmd
          ? allBlocked.find(
              (bd) =>
                bd.faktor_kapasitas < 1 &&
                deadlineYmd >= bd.tanggal_mulai &&
                deadlineYmd <= bd.tanggal_selesai,
            )
          : undefined;
        const nextBlock =
          allActiveBlocks
            .filter((b) => b.job_id === job.id && b.selesai >= nowIso)
            .sort((a, b) => a.mulai.localeCompare(b.mulai))[0] ?? null;

        return {
          ...job,
          has_conflict: Boolean(hitExam),
          conflict_label: hitExam ? `Bentrok ${hitExam.tipe.toUpperCase()}` : undefined,
          next_block: nextBlock,
        };
      }),
    };

    return ok(summary);
  } catch (error) {
    return handleApiError(error);
  }
}
