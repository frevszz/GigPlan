import { jobStatusSchema } from "@/lib/agent/schemas";
import { findFreeSlots } from "@/lib/scheduling/freeSlots";
import { createJobSchema } from "@/lib/schemas/api";
import { getRequestStore } from "@/lib/store";
import { created, handleApiError, ok, readJsonBody } from "@/lib/utils/http";
import {
  addDaysToYmd,
  DEFAULT_TIMEZONE,
  formatDateYmdInZone,
} from "@/lib/utils/time";

export async function GET(request: Request) {
  try {
    const store = await getRequestStore();
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");
    const groupParam = searchParams.get("group");

    let jobs;
    if (groupParam === "active") {
      jobs = await store.listJobs({ statuses: ["brief", "negosiasi", "dikerjakan"] });
    } else if (groupParam === "completed") {
      jobs = await store.listJobs({ statuses: ["selesai", "ditolak"] });
    } else if (statusParam) {
      jobs = await store.listJobs({ status: jobStatusSchema.parse(statusParam) });
    } else {
      jobs = await store.listJobs();
    }

    const [blocks, blockedDates] = await Promise.all([
      store.listJobBlocks({ statuses: ["aktif"] }),
      store.listBlockedDates(),
    ]);

    const nowIso = new Date().toISOString();
    const enriched = jobs.map((job) => {
      const upcoming = blocks
        .filter((b) => b.job_id === job.id && b.selesai >= nowIso)
        .sort((a, b) => a.mulai.localeCompare(b.mulai))[0] ?? null;

      const deadlineYmd = (job.deadline_klien ?? "").slice(0, 10);
      const hitExam = deadlineYmd
        ? blockedDates.find(
            (bd) =>
              bd.faktor_kapasitas < 1 &&
              deadlineYmd >= bd.tanggal_mulai &&
              deadlineYmd <= bd.tanggal_selesai,
          )
        : undefined;

      return {
        ...job,
        next_block: upcoming,
        has_conflict: Boolean(hitExam),
        conflict_label: hitExam ? `Bentrok ${hitExam.tipe.toUpperCase()}` : undefined,
      };
    });

    return ok(enriched);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const store = await getRequestStore();
    const body = await readJsonBody(request);
    const { auto_schedule, ...jobInput } = createJobSchema.parse(body);

    const job = await store.createJob(jobInput);
    let createdBlocks: unknown[] = [];

    if (auto_schedule) {
      const [profile, classSchedules, blockedDates, activeBlocks] =
        await Promise.all([
          store.getOrCreateProfile(),
          store.listClassSchedules(),
          store.listBlockedDates(),
          store.listJobBlocks({ statuses: ["aktif"] }),
        ]);

      const tz = profile.zona_waktu || DEFAULT_TIMEZONE;
      const startYmd = addDaysToYmd(formatDateYmdInZone(new Date(), tz), 1);
      const endYmd = job.deadline_klien
        ? job.deadline_klien.slice(0, 10)
        : addDaysToYmd(startYmd, 21);

      const slots = findFreeSlots({
        jam_estimasi: job.jam_estimasi ?? 4,
        tanggal_mulai: startYmd,
        tanggal_batas: endYmd >= startYmd ? endYmd : addDaysToYmd(startYmd, 21),
        jam_kerja_mulai: profile.jam_kerja_mulai,
        jam_kerja_selesai: profile.jam_kerja_selesai,
        max_jam_per_hari: Number(profile.max_jam_per_hari),
        jeda_menit: Number(profile.jeda_menit),
        zona_waktu: tz,
        cadangan_persen: 0,
        class_schedules: classSchedules,
        blocked_dates: blockedDates,
        job_blocks: activeBlocks,
      });

      if (slots.blok_usulan.length > 0) {
        createdBlocks = await store.createJobBlocks(
          slots.blok_usulan.map((b) => ({
            job_id: job.id,
            mulai: b.mulai,
            selesai: b.selesai,
            status: "aktif",
          })),
        );
      }
    }

    return created({ job, job_blocks: createdBlocks }, `/api/jobs/${job.id}`);
  } catch (error) {
    return handleApiError(error);
  }
}
