import { describe, expect, it } from "vitest";
import { expandClassSchedules } from "@/lib/calendar/recurrence";
import { checkConflicts } from "@/lib/scheduling/conflicts";
import { findFreeSlots } from "@/lib/scheduling/freeSlots";
import { evaluateDeadline } from "@/lib/scheduling/deadline";
import type { BlockedDate, ClassSchedule, JobBlock } from "@/types";

const baseClassSchedules: ClassSchedule[] = [
  {
    id: "cls-1",
    user_id: "user_demo_1",
    mata_kuliah: "Rekayasa Perangkat Lunak",
    hari: 1, // Senin
    jam_mulai: "08:00",
    jam_selesai: "10:30",
    tanggal_mulai_semester: "2026-09-01",
    tanggal_selesai_semester: "2027-02-28",
    created_at: "2026-12-25T00:00:00Z",
  },
];

const baseBlockedDates: BlockedDate[] = [
  {
    id: "blk-uts",
    user_id: "user_demo_1",
    judul: "Minggu UTS",
    tipe: "uts",
    tanggal_mulai: "2027-01-11",
    tanggal_selesai: "2027-01-13",
    faktor_kapasitas: 0.3,
    created_at: "2026-12-25T00:00:00Z",
  },
  {
    id: "blk-libur",
    user_id: "user_demo_1",
    judul: "Hari Libur Penuh",
    tipe: "libur",
    tanggal_mulai: "2027-01-05",
    tanggal_selesai: "2027-01-05",
    faktor_kapasitas: 0,
    created_at: "2026-12-25T00:00:00Z",
  },
];

const activeBlocks: JobBlock[] = [
  {
    id: "jb-1",
    user_id: "user_demo_1",
    job_id: "job-existing",
    mulai: "2027-01-04T13:00:00+07:00",
    selesai: "2027-01-04T16:00:00+07:00",
    status: "aktif",
    created_at: "2026-12-25T00:00:00Z",
  },
  {
    id: "jb-cancelled",
    user_id: "user_demo_1",
    job_id: "job-cancelled",
    mulai: "2027-01-04T17:00:00+07:00",
    selesai: "2027-01-04T19:00:00+07:00",
    status: "dibatalkan",
    created_at: "2026-12-25T00:00:00Z",
  },
];

describe("expandClassSchedules", () => {
  it("expands weekly classes inside semester bounds in Asia/Jakarta", () => {
    const events = expandClassSchedules(
      baseClassSchedules,
      "2027-01-04",
      "2027-01-18",
      "Asia/Jakarta",
    );

    expect(events).toHaveLength(3);
    expect(events[0].mulai).toBe("2027-01-04T01:00:00.000Z"); // 08:00 WIB
    expect(events[0].selesai).toBe("2027-01-04T03:30:00.000Z"); // 10:30 WIB
  });

  it("ignores dates outside semester boundaries", () => {
    const events = expandClassSchedules(
      baseClassSchedules,
      "2027-03-01",
      "2027-03-15",
      "Asia/Jakarta",
    );
    expect(events).toHaveLength(0);
  });
});

describe("checkConflicts", () => {
  it("detects overlap with class schedule and buffer violation", () => {
    const conflicts = checkConflicts({
      blok_usulan: [
        // 10:45 WIB violates 30-min buffer after class ending at 10:30 WIB
        {
          mulai: "2027-01-04T10:45:00+07:00",
          selesai: "2027-01-04T12:00:00+07:00",
        },
      ],
      class_schedules: baseClassSchedules,
      blocked_dates: [],
      job_blocks: activeBlocks,
      jeda_menit: 30,
      zona_waktu: "Asia/Jakarta",
    });

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].jenis).toBe("jeda");
  });

  it("detects overlap with zero-capacity blocked dates and active jobs, ignoring cancelled blocks", () => {
    const conflicts = checkConflicts({
      blok_usulan: [
        {
          mulai: "2027-01-05T09:00:00+07:00",
          selesai: "2027-01-05T11:00:00+07:00",
        },
        {
          mulai: "2027-01-04T14:00:00+07:00",
          selesai: "2027-01-04T15:00:00+07:00",
        },
        {
          mulai: "2027-01-04T17:00:00+07:00",
          selesai: "2027-01-04T18:30:00+07:00",
        },
      ],
      class_schedules: [],
      blocked_dates: baseBlockedDates,
      job_blocks: activeBlocks,
      jeda_menit: 30,
      zona_waktu: "Asia/Jakarta",
    });

    expect(conflicts.map((c) => c.jenis)).toEqual([
      "ujian_atau_libur",
      "job_lain",
    ]);
  });

  it("returns empty conflicts for a clean buffered slot", () => {
    const conflicts = checkConflicts({
      blok_usulan: [
        {
          mulai: "2027-01-04T11:00:00+07:00",
          selesai: "2027-01-04T12:30:00+07:00",
        },
      ],
      class_schedules: baseClassSchedules,
      blocked_dates: baseBlockedDates,
      job_blocks: activeBlocks,
      jeda_menit: 30,
      zona_waktu: "Asia/Jakarta",
    });

    expect(conflicts).toHaveLength(0);
  });
});

describe("findFreeSlots", () => {
  it("adds 20% revision buffer and respects max hours per day (PDF example: 14h -> 16.8h across 6 days)", () => {
    const result = findFreeSlots({
      jam_estimasi: 14,
      tanggal_mulai: "2027-01-04",
      tanggal_batas: "2027-01-20",
      jam_kerja_mulai: "08:00",
      jam_kerja_selesai: "21:00",
      max_jam_per_hari: 3,
      jeda_menit: 30,
      zona_waktu: "Asia/Jakarta",
      class_schedules: [],
      blocked_dates: [],
      job_blocks: [],
    });

    expect(result.terpenuhi).toBe(true);
    expect(result.jam_dengan_cadangan).toBeCloseTo(16.8, 2);
    expect(result.hari_terpakai).toBe(6);
    expect(result.tanggal_selesai_tercepat).not.toBeNull();
  });

  it("skips full holidays and scales daily capacity down during exam periods", () => {
    const result = findFreeSlots({
      jam_estimasi: 5,
      cadangan_persen: 0,
      tanggal_mulai: "2027-01-11", // UTS 11-13 Jan with faktor_kapasitas = 0.3
      tanggal_batas: "2027-01-15",
      jam_kerja_mulai: "08:00",
      jam_kerja_selesai: "20:00",
      max_jam_per_hari: 4, // During UTS: 4 * 0.3 = 1.2h/day
      jeda_menit: 30,
      zona_waktu: "Asia/Jakarta",
      class_schedules: [],
      blocked_dates: baseBlockedDates,
      job_blocks: [],
    });

    expect(result.terpenuhi).toBe(true);
    // 11, 12, 13 Jan each give at most 1.2h (total 3.6h), remaining 1.4h spills to 14 Jan
    expect(result.hari_terpakai).toBe(4);
    expect(result.blok_usulan[0].mulai.startsWith("2027-01-11")).toBe(true);
    expect(result.tanggal_selesai_tercepat?.startsWith("2027-01-14")).toBe(true);
  });

  it("avoids class schedules, active jobs, and buffer intervals", () => {
    const result = findFreeSlots({
      jam_estimasi: 3,
      cadangan_persen: 0,
      tanggal_mulai: "2027-01-04",
      tanggal_batas: "2027-01-06",
      jam_kerja_mulai: "08:00",
      jam_kerja_selesai: "18:00",
      max_jam_per_hari: 4,
      jeda_menit: 30,
      zona_waktu: "Asia/Jakarta",
      class_schedules: baseClassSchedules,
      blocked_dates: baseBlockedDates,
      job_blocks: activeBlocks,
    });

    expect(result.terpenuhi).toBe(true);
    const conflicts = checkConflicts({
      blok_usulan: result.blok_usulan,
      class_schedules: baseClassSchedules,
      blocked_dates: baseBlockedDates,
      job_blocks: activeBlocks,
      jeda_menit: 30,
      zona_waktu: "Asia/Jakarta",
    });
    expect(conflicts).toHaveLength(0);
  });
});

describe("evaluateDeadline", () => {
  it("marks deadline feasible when earliest completion is before client deadline", () => {
    const evalResult = evaluateDeadline({
      deadline_klien: "2027-01-12T17:00:00+07:00",
      tanggal_selesai_tercepat: "2027-01-10T15:00:00+07:00",
      harga_maks: 1050000,
      persen_kilat: 30,
    });

    expect(evalResult.muat).toBe(true);
    expect(evalResult.alternatif).toHaveLength(0);
  });

  it("returns up to 3 actionable alternatives when client deadline cannot be met", () => {
    const evalResult = evaluateDeadline({
      deadline_klien: "2027-01-09T17:00:00+07:00",
      tanggal_selesai_tercepat: "2027-01-12T16:00:00+07:00",
      harga_maks: 1050000,
      persen_kilat: 30,
    });

    expect(evalResult.muat).toBe(false);
    expect(evalResult.alternatif).toHaveLength(3);
    expect(evalResult.alternatif.map((a) => a.opsi)).toEqual([
      "geser_deadline",
      "biaya_kilat",
      "tolak",
    ]);
    expect(evalResult.alternatif[0].deadline_usulan).toBe(
      "2027-01-12T16:00:00+07:00",
    );
    expect(evalResult.alternatif[1].harga_usulan).toBe(1365000);
  });
});
