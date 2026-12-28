const timeZone = "Asia/Jakarta";
const dayInMilliseconds = 24 * 60 * 60 * 1000;

export function formatCalendarDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatDateInput(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return formatCalendarDate(new Date(Date.UTC(year, month - 1, day)));
}

export function getWeekInfo(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  const today = new Date(Date.UTC(value("year"), value("month") - 1, value("day")));
  const monday = new Date(
    today.getTime() - ((today.getUTCDay() + 6) % 7) * dayInMilliseconds,
  );
  return {
    range: `${formatCalendarDate(monday)}–${formatCalendarDate(
      new Date(monday.getTime() + 6 * dayInMilliseconds),
    )}`,
    time: new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone,
    }).format(now),
    days: Array.from({ length: 6 }, (_, index) => {
      const date = new Date(monday.getTime() + index * dayInMilliseconds);
      return {
        label: new Intl.DateTimeFormat("id-ID", {
          weekday: "short",
          timeZone: "UTC",
        }).format(date),
        date: date.getUTCDate(),
      };
    }),
    dateAfter: (days: number) =>
      formatCalendarDate(
        new Date(monday.getTime() + days * dayInMilliseconds),
      ),
  };
}
