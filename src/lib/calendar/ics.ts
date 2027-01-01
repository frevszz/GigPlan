import type { CalendarEventItem } from "@/types";

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function formatUtcIcsTimestamp(iso: string): string {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

export function generateIcsCalendar(
  events: CalendarEventItem[],
  calendarName = "GigPlan Schedule",
): string {
  const nowStamp = formatUtcIcsTimestamp(new Date().toISOString());
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GigPlan//Schedule Export//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  for (const ev of events) {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${escapeIcsText(ev.id)}@gigplan.local`);
    lines.push(`DTSTAMP:${nowStamp}`);
    lines.push(`DTSTART:${formatUtcIcsTimestamp(ev.mulai)}`);
    lines.push(`DTEND:${formatUtcIcsTimestamp(ev.selesai)}`);
    lines.push(`SUMMARY:${escapeIcsText(ev.judul)}`);

    const deskripsi =
      typeof ev.meta?.deskripsi === "string"
        ? ev.meta.deskripsi
        : `Kategori: ${ev.jenis}`;
    lines.push(`DESCRIPTION:${escapeIcsText(deskripsi)}`);
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}
