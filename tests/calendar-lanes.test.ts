import { describe, expect, it } from "vitest";
import { assignLanes } from "@/components/calendar-lanes";

const event = (id: string, jenis: string, mulai: string, selesai: string) => ({
  id,
  jenis,
  mulai: `2027-01-04T${mulai}:00+07:00`,
  selesai: `2027-01-04T${selesai}:00+07:00`,
});

describe("posisi blok kalender", () => {
  it("blok aktif tidak tertutup usulan pada jam yang sama", () => {
    const lanes = assignLanes([
      event("usulan-a", "usulan", "10:30", "13:30"),
      event("aktif", "job", "10:30", "13:30"),
      event("usulan-b", "usulan", "10:30", "12:18"),
    ]);
    expect(lanes.get("aktif")).toEqual({ lane: 0, lanes: 3 });
    expect(new Set([...lanes.values()].map((l) => l.lane)).size).toBe(3);
  });

  it("blok yang tidak bertumpuk tetap selebar kolom", () => {
    const lanes = assignLanes([
      event("kuliah", "kuliah", "08:00", "10:00"),
      event("aktif", "job", "10:00", "13:00"),
    ]);
    expect([...lanes.values()]).toEqual([
      { lane: 0, lanes: 1 },
      { lane: 0, lanes: 1 },
    ]);
  });

  it("jalur dipakai ulang setelah blok pertama selesai", () => {
    const lanes = assignLanes([
      event("panjang", "job", "08:00", "12:00"),
      event("pagi", "usulan", "08:00", "09:30"),
      event("siang", "usulan", "10:00", "11:00"),
    ]);
    expect(lanes.get("pagi")).toEqual({ lane: 1, lanes: 2 });
    expect(lanes.get("siang")).toEqual({ lane: 1, lanes: 2 });
  });
});
