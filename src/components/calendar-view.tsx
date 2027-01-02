"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  Download,
  Plus,
  X,
} from "lucide-react";
import type { CalendarEventItem } from "@/types";
import { assignLanes, type LanePosition } from "@/components/calendar-lanes";
import Button from "@/components/ui/button";

type ViewMode = "week" | "month" | "agenda";

const HOURS = Array.from({ length: 14 }, (_, i) => i + 7); // 07:00..20:00
const DAY_SHORT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

function toYmdWib(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function addDays(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function getMonday(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return addDays(ymd, -((dow + 6) % 7));
}

function getWibHoursFloat(iso: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h + m / 60;
}

function formatHm(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
}

function formatDayShortHeader(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function formatRangeHeading(fromYmd: string, toYmd: string): string {
  const fmt = (ymd: string) => {
    const [y, m, d] = ymd.split("-").map(Number);
    return new Intl.DateTimeFormat("id-ID", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(y, m - 1, d)));
  };
  const a = fmt(fromYmd);
  const b = fmt(toYmd);
  return a === b ? a : `${a} - ${b}`;
}

function laneStyle(position: LanePosition | undefined, sidePadding: number) {
  const { lane, lanes } = position ?? { lane: 0, lanes: 1 };
  const width = `(100% - ${sidePadding * 2}px) / ${lanes}`;
  return {
    left: `calc(${sidePadding}px + ${width} * ${lane})`,
    width: `calc(${width}${lanes > 1 ? " - 2px" : ""})`,
  };
}

export default function CalendarView() {
  const [view, setView] = useState<ViewMode>("week");
  const [anchorYmd, setAnchorYmd] = useState<string>(() => toYmdWib(new Date()));
  const [selectedDayYmd, setSelectedDayYmd] = useState<string>(() => toYmdWib(new Date()));
  const [periodPickerOpen, setPeriodPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(() => Number(toYmdWib(new Date()).slice(0, 4)));
  const [pickerMonth, setPickerMonth] = useState(() => Number(toYmdWib(new Date()).slice(5, 7)) - 1);
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    kuliah: true,
    ujian: true,
    job: true,
    usulan: true,
  });

  const range = useMemo(() => {
    if (view === "month") {
      const [y, m] = anchorYmd.split("-").map(Number);
      const firstOfMonth = `${y}-${String(m).padStart(2, "0")}-01`;
      const start = getMonday(firstOfMonth);
      return { from: start, to: addDays(start, 34) };
    }
    const monday = getMonday(anchorYmd);
    return { from: monday, to: addDays(monday, 6) };
  }, [anchorYmd, view]);

  useEffect(() => {
    let active = true;
    fetch(`/api/calendar?from=${range.from}&to=${range.to}`)
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (ok && Array.isArray(json.data)) {
          setEvents(json.data as CalendarEventItem[]);
          setError(null);
        } else {
          setError(json.error?.message ?? "Gagal memuat jadwal kalender.");
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("Gagal terhubung ke server.");
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [range.from, range.to]);

  const visibleEvents = useMemo(
    () =>
      events.filter((ev) => {
        if (ev.jenis === "kuliah") return filters.kuliah;
        if (ev.jenis === "ujian" || ev.jenis === "libur") return filters.ujian;
        if (ev.jenis === "job") return filters.job;
        return filters.usulan;
      }),
    [events, filters],
  );

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(getMonday(anchorYmd), i)),
    [anchorYmd],
  );

  const allDayBanners = visibleEvents.filter((ev) => ev.allDay);
  const timedEvents = visibleEvents.filter((ev) => !ev.allDay);
  const lanePositions = assignLanes(timedEvents);
  const todayYmd = toYmdWib(new Date());

  function stepRange(direction: -1 | 1) {
    const delta = view === "month" ? direction * 28 : direction * 7;
    setAnchorYmd((curr) => addDays(curr, delta));
    setSelectedDayYmd((curr) => addDays(curr, delta));
  }

  return (
    <main className="mobile-app-main mx-auto w-[calc(100%-48px)] max-w-[1152px] pt-8 pb-10 max-[760px]:w-[calc(100%-40px)] max-[760px]:pt-3 max-[760px]:pb-28">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0 text-[30px] leading-tight font-bold tracking-[-1px] max-[760px]:text-[34px]">
            Kalender
          </h1>
          <p className="mt-[7px] mb-0 text-sm text-[#475569] max-[760px]:hidden">
            Zona waktu Asia/Jakarta (WIB). Blok usulan agen tampil bergaris
            putus-putus sampai kamu menyetujuinya.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-[760px]:hidden">
          <Link
            href="/settings"
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#64748b] bg-white px-3 text-xs font-semibold text-[#0f172a] no-underline hover:bg-[#f8fafc]"
          >
            <Plus size={14} aria-hidden="true" />
            Atur Kuliah & Ujian
          </Link>
          <a
            href={`/api/calendar/export?from=${range.from}&to=${addDays(range.from, 30)}`}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#4f46e5] px-3.5 text-xs font-semibold text-white no-underline hover:bg-[#4338ca]"
          >
            <Download size={14} aria-hidden="true" />
            Ekspor .ics
          </a>
        </div>
      </div>

      <div className="mt-4 hidden max-[760px]:block">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <button
            type="button"
            className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full bg-[#eef2ff] px-4 text-sm font-bold text-[#3730a3]"
            onClick={() => {
              const [year, month] = selectedDayYmd.split("-").map(Number);
              setPickerYear(year);
              setPickerMonth(month - 1);
              setPeriodPickerOpen(true);
            }}
            aria-haspopup="dialog"
          >
            {MONTHS[Number(selectedDayYmd.slice(5, 7)) - 1]} {selectedDayYmd.slice(0, 4)}
            <ChevronDown size={16} aria-hidden="true" />
          </button>
          <div className="flex gap-2">
            <Link
              href="/settings#classes"
              className="inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-2xl bg-[#eef2ff] px-3 text-[11px] font-semibold text-[#3730a3] no-underline"
            >
              <CalendarIcon size={14} aria-hidden="true" /> Jadwal kuliah
            </Link>
            <Link
              href="/settings#blocked"
              className="inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-2xl bg-[#eef2ff] px-3 text-[11px] font-semibold text-[#3730a3] no-underline"
            >
              <CalendarIcon size={14} aria-hidden="true" /> Blok ujian
            </Link>
          </div>
        </div>
        <div className="mt-5 flex items-center justify-between">
          <h2 className="m-0 text-[13px] font-bold">Pilih tanggal</h2>
          <button
            type="button"
            className="touch-target text-[12px] font-semibold text-[#3730a3]"
            onClick={() => setPeriodPickerOpen(true)}
          >
            Semua tanggal&nbsp; ›
          </button>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1.5">
          {weekDays.map((ymd, index) => {
            const selected = ymd === selectedDayYmd;
            const isExamDay = allDayBanners.some((event) => {
              const start = String(event.meta?.tanggal_mulai ?? event.mulai.slice(0, 10));
              const end = String(event.meta?.tanggal_selesai ?? event.selesai.slice(0, 10));
              return ymd >= start && ymd <= end;
            });
            return (
              <button
                type="button"
                key={ymd}
                onClick={() => setSelectedDayYmd(ymd)}
                aria-pressed={selected}
                className={`flex h-[60px] flex-col items-center justify-center rounded-full text-center ${
                  selected
                    ? "bg-[#4f46e5] text-white"
                    : isExamDay
                      ? "bg-[#fce7eb] text-[#9f1239]"
                      : "bg-[#f1f5f9] text-[#0f172a]"
                }`}
              >
                <span className="text-[10px]">{DAY_SHORT[index]}</span>
                <span className="text-[18px] font-bold leading-6">{Number(ymd.slice(8, 10))}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <h2 className="m-0 text-[24px] font-bold tracking-[-0.5px]">
            {new Intl.DateTimeFormat("id-ID", {
              weekday: "long",
              day: "numeric",
              month: "long",
              timeZone: "UTC",
            }).format(new Date(`${selectedDayYmd}T12:00:00Z`))}
          </h2>
          <span className="rounded-lg bg-[#f1f5f9] px-2 py-1 text-[11px] font-bold text-[#475569]">WIB</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-semibold">
          {[
            ["Kuliah", "bg-[#e0f2fe] text-[#075985]"],
            ["Ujian", "bg-[#fce7eb] text-[#9f1239]"],
            ["Job aktif", "bg-[#dcfce7] text-[#166534]"],
            ["Usulan agen", "bg-[#ede9fe] text-[#5b21b6]"],
          ].map(([label, color]) => (
            <span className={`rounded-full px-2.5 py-1 ${color}`} key={label}>{label}</span>
          ))}
        </div>
        {allDayBanners
          .filter((event) => {
            const start = String(event.meta?.tanggal_mulai ?? event.mulai.slice(0, 10));
            const end = String(event.meta?.tanggal_selesai ?? event.selesai.slice(0, 10));
            return selectedDayYmd >= start && selectedDayYmd <= end;
          })
          .map((event) => (
            <p
              className="mt-3 mb-0 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[13px] font-semibold text-[#b91c1c]"
              key={event.id}
            >
              {event.judul}
            </p>
          ))}
        <div className="mt-4 grid grid-cols-[48px_1fr]">
          <div className="flex flex-col">
            {HOURS.map((hour) => (
              <span className="h-[43px] border-t border-[#dbe4ef] pt-1 text-[11px] text-[#64748b]" key={hour}>
                {String(hour).padStart(2, "0")}.00
              </span>
            ))}
          </div>
          <div className="relative border-l border-[#dbe4ef]">
            {HOURS.map((hour) => (
              <div className="h-[43px] border-t border-[#dbe4ef]" key={hour} />
            ))}
            {timedEvents
              .filter((event) => toYmdWib(new Date(event.mulai)) === selectedDayYmd)
              .map((event) => {
                const start = Math.max(7, getWibHoursFloat(event.mulai));
                const end = Math.min(21, getWibHoursFloat(event.selesai));
                const style =
                  event.jenis === "kuliah"
                    ? "border-[#bae6fd] bg-[#e0f2fe] text-[#0c4a6e]"
                    : event.jenis === "job"
                      ? "border-[#bbf7d0] bg-[#dcfce7] text-[#14532d]"
                      : "border-dashed border-[#a78bfa] bg-[#ede9fe] text-[#4c1d95]";
                return (
                  <div
                    className={`absolute overflow-hidden rounded-2xl border px-3 py-2 ${style}`}
                    key={event.id}
                    style={{
                      ...laneStyle(lanePositions.get(event.id), 8),
                      top: `${(start - 7) * 43 + 4}px`,
                      height: `${Math.max(42, (end - start) * 43 - 3)}px`,
                    }}
                  >
                    <p className="m-0 text-[11px] font-semibold">{formatHm(event.mulai)}–{formatHm(event.selesai)}</p>
                    <p className="mt-1 mb-0 truncate text-[14px] font-bold">{event.judul}</p>
                  </div>
                );
              })}
          </div>
        </div>
      </div>

      {periodPickerOpen && typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/30 p-5"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setPeriodPickerOpen(false);
            }}
          >
            <section
              aria-labelledby="calendar-period-title"
              aria-modal="true"
              className="max-h-[calc(100dvh-32px)] w-full max-w-[408px] overflow-y-auto rounded-[24px] bg-white p-5 shadow-2xl"
              role="dialog"
            >
              <div className="flex items-center justify-between">
                <h2 className="m-0 text-[24px] font-bold" id="calendar-period-title">Pilih periode</h2>
                <button
                  type="button"
                  className="grid size-11 place-items-center rounded-full bg-[#f1f5f9] text-[#3730a3]"
                  aria-label="Tutup pemilih periode"
                  onClick={() => setPeriodPickerOpen(false)}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
              <p className="mt-3 mb-2 text-[13px] font-semibold">Tahun</p>
              <div className="grid grid-cols-3 gap-1.5">
                {[pickerYear - 1, pickerYear, pickerYear + 1].map((year) => (
                  <button
                    type="button"
                    className={`h-11 rounded-xl text-sm font-semibold ${year === pickerYear ? "bg-[#eef2ff] text-[#3730a3]" : "bg-[#f1f5f9] text-[#3730a3]"}`}
                    key={year}
                    onClick={() => setPickerYear(year)}
                    aria-pressed={year === pickerYear}
                  >
                    {year}
                  </button>
                ))}
              </div>
              <p className="mt-3 mb-2 text-[13px] font-semibold">Bulan</p>
              <div className="grid grid-cols-4 gap-1.5">
                {MONTHS.map((month, index) => (
                  <button
                    type="button"
                    className={`h-11 rounded-xl text-sm font-semibold ${index === pickerMonth ? "bg-[#eef2ff] text-[#3730a3]" : "bg-[#f1f5f9] text-[#3730a3]"}`}
                    key={month}
                    onClick={() => setPickerMonth(index)}
                    aria-pressed={index === pickerMonth}
                  >
                    {month.slice(0, 3)}
                  </button>
                ))}
              </div>
              <p className="mt-3 mb-0 text-[13px] font-semibold">Tanggal</p>
              <p className="mt-0.5 mb-2 text-xs text-[#64748b]">Ketuk tanggal untuk menampilkan agendanya.</p>
              <div className="grid grid-cols-7 gap-1.5">
                {Array.from(
                  { length: new Date(pickerYear, pickerMonth + 1, 0).getDate() },
                  (_, index) => index + 1,
                ).map((day) => {
                  const ymd = `${pickerYear}-${String(pickerMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                  const selected = ymd === selectedDayYmd;
                  return (
                    <button
                      type="button"
                      className={`h-11 rounded-xl text-sm font-semibold ${selected ? "bg-[#4f46e5] text-white" : "bg-[#f1f5f9] text-[#3730a3]"}`}
                      key={day}
                      onClick={() => {
                        setSelectedDayYmd(ymd);
                        setAnchorYmd(ymd);
                        setPeriodPickerOpen(false);
                      }}
                      aria-pressed={selected}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>,
          document.body,
        )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 max-[760px]:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex">
            <Button
              className="h-10 rounded-l-lg px-2.5"
              variant="outline"
              onClick={() => stepRange(-1)}
              aria-label="Rentang sebelumnya"
            >
              <ChevronLeft size={16} />
            </Button>
            <Button
              className="-ml-px h-10 px-3 text-xs"
              variant="outline"
              onClick={() => {
                setAnchorYmd(todayYmd);
                setSelectedDayYmd(todayYmd);
              }}
            >
              <CalendarIcon size={14} className="mr-1.5" />
              Hari ini
            </Button>
            <Button
              className="-ml-px h-10 rounded-r-lg px-2.5"
              variant="outline"
              onClick={() => stepRange(1)}
              aria-label="Rentang berikutnya"
            >
              <ChevronRight size={16} />
            </Button>
          </div>

          <div className="inline-flex">
            {(
              [
                ["month", "Bulan"],
                ["week", "Minggu"],
                ["agenda", "Agenda"],
              ] as const
            ).map(([key, label], idx) => (
              <Button
                key={key}
                className={`h-10 px-3.5 text-xs ${
                  idx === 0
                    ? "rounded-l-lg"
                    : idx === 2
                      ? "-ml-px rounded-r-lg"
                      : "-ml-px"
                }`}
                variant={view === key ? "tab-active" : "tab"}
                onClick={() => setView(key)}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>

        <p className="m-0 text-sm font-bold text-[#0f172a]">
          {formatRangeHeading(range.from, range.to)}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-[#475569] max-[760px]:hidden">
        {(
          [
            ["kuliah", "Kuliah", "border-[#cbd5e1] bg-[#f1f5f9]"],
            ["ujian", "Ujian / Libur", "border-[#fecaca] bg-[#fef2f2]"],
            ["job", "Job aktif", "border-[#4f46e5] bg-[#4f46e5]"],
            ["usulan", "Usulan agen", "border-dashed border-[#4f46e5] bg-[#eef2ff]"],
          ] as const
        ).map(([key, label, swatch]) => (
          <label key={key} className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={filters[key]}
              onChange={(e) =>
                setFilters((f) => ({ ...f, [key]: e.target.checked }))
              }
              className="accent-[#4f46e5]"
            />
            <span className={`inline-block size-3 rounded-xs border ${swatch}`} />
            <span>{label}</span>
          </label>
        ))}
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm text-[#b91c1c]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-5 rounded-xl border border-[#dbe4ef] bg-white p-8 text-sm text-[#64748b] max-[760px]:hidden">
          Memuat kalender...
        </div>
      ) : view === "week" ? (
        <div className="mt-5 overflow-x-auto rounded-xl border border-[#dbe4ef] bg-white max-[760px]:hidden">
          <div className="min-w-[700px]">
            <div className="grid grid-cols-[72px_repeat(7,1fr)] border-b border-[#dbe4ef]">
              <div className="p-3 text-[11px] font-semibold text-[#64748b]" />
              {weekDays.map((ymd, idx) => {
                const isToday = ymd === todayYmd;
                return (
                  <div
                    key={ymd}
                    className="border-l border-[#e2e8f0] px-3 py-2.5 text-left"
                  >
                    <p className="m-0 text-[11px] font-semibold text-[#64748b]">
                      {DAY_SHORT[idx]}
                    </p>
                    <p
                      className={`mt-0.5 mb-0 text-sm font-bold ${
                        isToday ? "text-[#4f46e5]" : "text-[#0f172a]"
                      }`}
                    >
                      {formatDayShortHeader(ymd)}
                    </p>
                  </div>
                );
              })}
            </div>

            {allDayBanners.length > 0 && (
              <div className="grid grid-cols-[72px_repeat(7,1fr)] border-b border-[#dbe4ef] bg-[#fafafa]">
                <div className="px-2 py-2 text-[11px] text-[#64748b]">
                  Sepanjang hari
                </div>
                {weekDays.map((ymd) => {
                  const hits = allDayBanners.filter((b) => {
                    const s = String(b.meta?.tanggal_mulai ?? b.mulai.slice(0, 10));
                    const e = String(b.meta?.tanggal_selesai ?? b.selesai.slice(0, 10));
                    return ymd >= s && ymd <= e;
                  });
                  return (
                    <div
                      key={`allday-${ymd}`}
                      className="flex flex-col gap-1 border-l border-[#e2e8f0] p-1.5"
                    >
                      {hits.map((h) => (
                        <div
                          key={`${h.id}-${ymd}`}
                          className="truncate rounded border border-[#fecaca] bg-[#fef2f2] px-2 py-1 text-[11px] font-semibold text-[#b91c1c]"
                          title={h.judul}
                        >
                          {h.judul}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-[72px_repeat(7,1fr)]">
              <div className="flex flex-col">
                {HOURS.map((hour) => (
                  <div
                    key={hour}
                    className="h-14 border-b border-[#f1f5f9] pr-2 pt-1 text-right text-[11px] text-[#64748b]"
                  >
                    {String(hour).padStart(2, "0")}:00
                  </div>
                ))}
              </div>

              {weekDays.map((ymd) => {
                const dayEvents = timedEvents.filter(
                  (ev) => toYmdWib(new Date(ev.mulai)) === ymd,
                );
                return (
                  <div
                    key={`col-${ymd}`}
                    className="relative border-l border-[#e2e8f0]"
                    style={{ height: `${HOURS.length * 56}px` }}
                  >
                    {HOURS.map((hour) => (
                      <div
                        key={hour}
                        className="h-14 border-b border-[#f1f5f9]"
                      />
                    ))}

                    {dayEvents.map((ev) => {
                      const startH = Math.max(7, getWibHoursFloat(ev.mulai));
                      const endH = Math.min(21, getWibHoursFloat(ev.selesai));
                      const topPx = (startH - 7) * 56;
                      const heightPx = Math.max(30, (endH - startH) * 56);

                      const cls =
                        ev.jenis === "kuliah"
                          ? "border-[#cbd5e1] bg-[#f1f5f9] text-[#334155]"
                          : ev.jenis === "job"
                            ? "border-[#4338ca] bg-[#4f46e5] text-white"
                            : "border-dashed border-2 border-[#4f46e5] bg-[#eef2ff]/95 text-[#3730a3]";

                      const position = lanePositions.get(ev.id);
                      const sideBySide = (position?.lanes ?? 1) > 1;

                      const cardContent = (
                        <div
                          className={`absolute overflow-hidden rounded-md border ${sideBySide ? "px-1" : "px-2"} py-1 text-[11px] leading-tight shadow-2xs ${cls}`}
                          style={{
                            ...laneStyle(position, 4),
                            top: `${topPx}px`,
                            height: `${heightPx}px`,
                          }}
                          title={`${ev.judul} (${formatHm(ev.mulai)}-${formatHm(ev.selesai)})`}
                        >
                          {ev.jenis === "usulan" && (
                            <span className="block text-[10px] font-bold uppercase tracking-wide">
                              Usulan
                            </span>
                          )}
                          <span className="block text-[10px] opacity-85">
                            {formatHm(ev.mulai)}-{formatHm(ev.selesai)}
                          </span>
                          <span className="block truncate font-bold">
                            {ev.judul}
                          </span>
                        </div>
                      );

                      if (ev.jenis === "usulan") {
                        return (
                          <Link
                            key={ev.id}
                            href={
                              typeof ev.meta?.job_id === "string"
                                ? `/agent-room?jobId=${ev.meta.job_id}`
                                : "/agent-room"
                            }
                            className="no-underline"
                          >
                            {cardContent}
                          </Link>
                        );
                      }
                      return <div key={ev.id}>{cardContent}</div>;
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : view === "month" ? (
        <div className="mt-5 grid grid-cols-7 overflow-hidden rounded-xl border border-[#dbe4ef] bg-white max-[760px]:hidden">
          {DAY_SHORT.map((d) => (
            <div
              key={d}
              className="border-b border-r border-[#e2e8f0] bg-[#f8fafc] px-2 py-2 text-xs font-bold text-[#475569] last:border-r-0"
            >
              {d}
            </div>
          ))}
          {Array.from({ length: 35 }, (_, i) => addDays(range.from, i)).map(
            (ymd) => {
              const items = visibleEvents.filter((ev) => {
                if (ev.allDay) {
                  const s = String(ev.meta?.tanggal_mulai ?? ev.mulai.slice(0, 10));
                  const e = String(ev.meta?.tanggal_selesai ?? ev.selesai.slice(0, 10));
                  return ymd >= s && ymd <= e;
                }
                return toYmdWib(new Date(ev.mulai)) === ymd;
              });
              return (
                <div
                  key={ymd}
                  className="min-h-[104px] border-b border-r border-[#e2e8f0] p-1.5"
                >
                  <p
                    className={`m-0 text-xs font-bold ${
                      ymd === todayYmd ? "text-[#4f46e5]" : "text-[#475569]"
                    }`}
                  >
                    {Number(ymd.slice(8, 10))}
                  </p>
                  <div className="mt-1 flex flex-col gap-1">
                    {items.slice(0, 3).map((ev) => (
                      <div
                        key={`${ev.id}-${ymd}`}
                        className={`truncate rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          ev.jenis === "kuliah"
                            ? "bg-[#f1f5f9] text-[#334155]"
                            : ev.jenis === "ujian" || ev.jenis === "libur"
                              ? "bg-[#fef2f2] text-[#b91c1c]"
                              : ev.jenis === "job"
                                ? "bg-[#4f46e5] text-white"
                                : "border border-dashed border-[#4f46e5] bg-[#eef2ff] text-[#3730a3]"
                        }`}
                      >
                        {ev.judul}
                      </div>
                    ))}
                    {items.length > 3 && (
                      <span className="text-[10px] text-[#64748b]">
                        +{items.length - 3} lainnya
                      </span>
                    )}
                  </div>
                </div>
              );
            },
          )}
        </div>
      ) : (
        <div className="mt-5 flex flex-col gap-2 rounded-xl border border-[#dbe4ef] bg-white p-5 max-[760px]:hidden">
          {visibleEvents.length === 0 ? (
            <p className="m-0 text-sm text-[#64748b]">
              Tidak ada agenda pada rentang tanggal ini.
            </p>
          ) : (
            visibleEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#e2e8f0] px-4 py-3 text-sm"
              >
                <div>
                  <span className="mr-2 rounded bg-[#f1f5f9] px-2 py-0.5 text-[11px] font-bold uppercase text-[#475569]">
                    {ev.jenis}
                  </span>
                  <strong className="text-[#0f172a]">{ev.judul}</strong>
                </div>
                <span className="text-xs text-[#64748b]">
                  {ev.allDay
                    ? `${String(ev.meta?.tanggal_mulai ?? "")} s.d. ${String(ev.meta?.tanggal_selesai ?? "")}`
                    : `${toYmdWib(new Date(ev.mulai))} · ${formatHm(ev.mulai)}-${formatHm(ev.selesai)} WIB`}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </main>
  );
}
