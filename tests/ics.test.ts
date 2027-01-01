import { describe, expect, it } from "vitest";
import { generateIcsCalendar } from "@/lib/calendar/ics";

describe("generateIcsCalendar", () => {
  it("produces RFC 5545 compliant ICS with CRLF line endings and escaped text", () => {
    const ics = generateIcsCalendar(
      [
        {
          id: "evt-1",
          judul: "Kerja: Desain, UI; Revisi\\1",
          jenis: "job",
          mulai: "2027-01-04T09:00:00.000Z",
          selesai: "2027-01-04T11:30:00.000Z",
          meta: { deskripsi: "Baris 1\nBaris 2" },
        },
      ],
      "GigPlan Jadwal",
    );

    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("VERSION:2.0\r\n");
    expect(ics).toContain("BEGIN:VEVENT\r\n");
    expect(ics).toContain("UID:evt-1@gigplan.local\r\n");
    expect(ics).toContain("DTSTART:20270104T090000Z\r\n");
    expect(ics).toContain("DTEND:20270104T113000Z\r\n");
    expect(ics).toContain("SUMMARY:Kerja: Desain\\, UI\\; Revisi\\\\1\r\n");
    expect(ics).toContain("DESCRIPTION:Baris 1\\nBaris 2\r\n");
    expect(ics).toContain("END:VEVENT\r\n");
    expect(ics).toContain("END:VCALENDAR\r\n");
  });

  it("handles empty event list cleanly", () => {
    const ics = generateIcsCalendar([], "GigPlan Kosong");
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).not.toContain("BEGIN:VEVENT");
    expect(ics).toContain("END:VCALENDAR\r\n");
  });
});
