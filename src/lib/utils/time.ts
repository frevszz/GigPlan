import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export const DEFAULT_TIMEZONE = "Asia/Jakarta";

export function combineDateAndTime(
  dateYmd: string,
  timeHm: string,
  timeZone = DEFAULT_TIMEZONE,
): Date {
  const normalizedTime = timeHm.length === 5 ? `${timeHm}:00` : timeHm;
  return fromZonedTime(`${dateYmd}T${normalizedTime}`, timeZone);
}

export function formatIsoInZone(
  date: Date,
  timeZone = DEFAULT_TIMEZONE,
): string {
  return formatInTimeZone(date, timeZone, "yyyy-MM-dd'T'HH:mm:ssXXX");
}

export function formatDateYmdInZone(
  date: Date,
  timeZone = DEFAULT_TIMEZONE,
): string {
  return formatInTimeZone(date, timeZone, "yyyy-MM-dd");
}

// Calendar date weekday (0 = Sunday .. 6 = Saturday) is timezone-independent for YYYY-MM-DD.
export function getDayOfWeekFromYmd(dateYmd: string): number {
  const [y, m, d] = dateYmd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDaysToYmd(dateYmd: string, days: number): string {
  const [y, m, d] = dateYmd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = String(dt.getUTCFullYear()).padStart(4, "0");
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function enumerateDatesYmd(startYmd: string, endYmd: string): string[] {
  if (startYmd > endYmd) return [];
  const dates: string[] = [];
  let current = startYmd;
  let guard = 0;
  while (current <= endYmd && guard < 730) {
    dates.push(current);
    current = addDaysToYmd(current, 1);
    guard += 1;
  }
  return dates;
}
