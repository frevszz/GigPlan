"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { DashboardSummary, Job } from "@/types";
import { getWeekInfo } from "@/lib/dashboard-date";

function formatPriceRange(job: Job): string {
  const fmt = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`;
  if (job.harga_final != null) return fmt(job.harga_final);
  if (job.harga_min != null && job.harga_maks != null) {
    return `${fmt(job.harga_min)}-${fmt(job.harga_maks)}`;
  }
  if (job.harga_min != null) return fmt(job.harga_min);
  return "Belum ditentukan";
}

function formatDeadline(iso: string | null): string {
  if (!iso) return "Belum ditentukan";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
}

function statusLabel(status: Job["status"]): string {
  switch (status) {
    case "dikerjakan":
      return "Sedang dikerjakan";
    case "selesai":
      return "Selesai";
    case "ditolak":
      return "Ditolak";
    default:
      return "Perencanaan";
  }
}

function actionBadgeLabel(tipe: string): string {
  switch (tipe) {
    case "schedule_blocks":
      return "Usulan jadwal";
    case "client_reply":
      return "Draf balasan";
    case "create_job":
      return "Usulan job baru";
    default:
      return "Pembaruan job";
  }
}

export default function Dashboard() {
  const [now, setNow] = useState<Date | null>(null);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const updateNow = () => setNow(new Date());
    updateNow();
    const interval = setInterval(updateNow, 60_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard")
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        if (json.data) {
          setSummary(json.data as DashboardSummary);
        } else {
          setError(json.error?.message ?? "Gagal memuat ringkasan dashboard.");
        }
      })
      .catch(() => {
        if (active) setError("Tidak dapat terhubung ke server.");
      });
    return () => {
      active = false;
    };
  }, []);

  const week = now ? getWeekInfo(now) : null;

  return (
    <main
      className="mobile-app-main relative mx-auto w-[calc(100%-48px)] max-w-[1152px] px-0 pt-8 pb-10 max-[760px]:-mt-2 max-[760px]:w-[calc(100%-40px)] max-[760px]:pt-0 max-[760px]:pb-28"
      id="dashboard"
    >
      <div className="mobile-dashboard-hero mb-[25px] flex flex-wrap items-end justify-between gap-4">
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute right-0 bottom-0 hidden h-[64px] w-[120px] text-[#c7e4f8] max-[760px]:block"
          viewBox="0 0 120 64"
        >
          <path
            fill="currentColor"
            d="M120 64H5C2 61 0 57 0 52c0-13 10-23 23-23 4 0 7 1 10 2C36 17 49 7 64 7c14 0 26 9 30 22 3-1 5-1 8-1 10 0 18 8 18 18v18Z"
          />
        </svg>
        <div className="max-[760px]:hidden">
          <h1 className="m-0 text-[30px] leading-tight font-bold tracking-[-1.1px] max-[420px]:text-[26px]">
            Ringkasan minggu ini
          </h1>
          <p className="mt-[7px] mb-0 text-sm leading-[1.5] text-[#475569]">
            {week
              ? `${summary?.week_range ?? week.range} · pukul ${week.time} WIB (${summary?.profile.zona_waktu ?? "Asia/Jakarta"}).`
              : "Memuat tanggal dan waktu..."}{" "}
            {summary?.mode === "local"
              ? "Berjalan dengan penyimpanan demo lokal (data sintetis)."
              : summary?.mode === "supabase"
                ? "Tersinkron ke Supabase."
                : ""}
          </p>
        </div>
        <div className="relative z-10 hidden max-[760px]:block">
          <p className="m-0 text-[13px] font-semibold text-[#3730a3]">
            Ringkasan minggu ini
          </p>
          <h1 className="mt-1 mb-0 text-[36px] leading-tight font-bold tracking-[-1.2px]">
            Halo, {summary?.profile.nama ?? "Rani"}!
          </h1>
          <p className="mt-1 mb-0 text-[13px] text-[#475569]">
            {summary?.week_range ?? week?.range ?? "Memuat tanggal..."} · Asia/Jakarta (WIB)
          </p>
        </div>
        <Link
          href="/agent-room"
          className="inline-flex h-11 items-center rounded-lg bg-[#4f46e5] px-4 text-sm font-semibold text-white no-underline hover:bg-[#4338ca] max-[760px]:hidden"
        >
          Proses brief di Ruang Agen
        </Link>
      </div>

      {error && (
        <div className="mb-5 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm text-[#b91c1c]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-[1.55fr_1fr] items-start gap-5 max-[760px]:grid-cols-1">
        <section
          className="min-w-0 rounded-xl border border-[#dbe4ef] bg-white px-6 py-[22px] max-[760px]:flex max-[760px]:flex-col max-[760px]:px-[17px] max-[760px]:py-[19px]"
          id="weekly-capacity"
        >
          <div className="flex items-center justify-between gap-4">
            <h2 className="m-0 text-base font-bold tracking-[-0.25px]">
              Kapasitas minggu ini
            </h2>
            <span className="whitespace-nowrap text-xs font-semibold text-[#475569]">
              {summary?.week_range ?? week?.range ?? "Memuat..."}
            </span>
          </div>

          <p className="mt-5 mb-2 text-sm text-[#475569] max-[760px]:order-1 max-[760px]:mt-[10px] max-[760px]:mb-[10px] max-[760px]:flex max-[760px]:items-baseline max-[760px]:gap-1">
            <strong className="mr-[3px] text-base text-[#0f172a] max-[760px]:mr-0 max-[760px]:text-[34px] max-[760px]:leading-none max-[760px]:text-[#4f46e5]">
              {summary?.total_booked_hours ?? 0}
            </strong>{" "}
            dari {summary?.total_capacity_hours ?? 0} jam kapasitas
          </p>
          <p className="mt-0 mb-[23px] min-h-[21px] text-[13px] leading-[1.5] text-[#475569] max-[760px]:order-3 max-[760px]:mt-[9px] max-[760px]:mb-0">
            {summary?.capacity_note ?? "Memuat kapasitas mingguan..."}
          </p>

          <div className="grid grid-cols-6 gap-[11px] max-[760px]:order-2 max-[760px]:gap-[7px] max-[420px]:gap-[5px]">
            {(summary?.days ?? []).map((day) => (
              <div className="min-w-0 text-xs text-[#475569]" key={day.date_ymd}>
                <span className="mb-2 flex items-center gap-1 font-bold max-[420px]:text-[10px] max-[760px]:hidden">
                  {day.label}
                  <span className="font-normal text-[#64748b]">
                    {day.day_number}
                  </span>
                </span>
                <span
                  className={`grid h-[62px] place-items-center rounded-[5px] border text-[11px] font-bold max-[760px]:h-[60px] max-[760px]:flex max-[760px]:flex-col max-[760px]:justify-center max-[760px]:gap-[2px] max-[760px]:rounded-[10px] max-[760px]:text-[10px] ${
                    day.type === "exam"
                      ? "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]"
                      : day.type === "booked"
                        ? "border-[#4f46e5] bg-[#4f46e5] text-white"
                        : "border-[#dbe4ef] bg-[#f1f5f9] text-[#475569]"
                  }`}
                >
                  <span className="hidden max-[760px]:block">{day.label}</span>
                  <span className="max-[760px]:hidden">{day.detail}</span>
                  <span className="hidden max-[760px]:block">
                    {day.type === "exam"
                      ? day.detail
                      : `${day.booked_hours}/${day.capacity_hours}`}
                  </span>
                  {day.capacity_hours === 0 && (
                    <span className="hidden text-[9px] font-medium max-[760px]:block">
                      0 jam
                    </span>
                  )}
                </span>
                <span className="mt-[9px] block whitespace-nowrap max-[760px]:hidden">
                  {day.capacity_hours === 0
                    ? "0 jam"
                    : `${day.booked_hours}/${day.capacity_hours}`}
                </span>
              </div>
            ))}
          </div>

          <Link
            className="touch-target mt-[29px] inline-block text-[13px] font-semibold text-[#4f46e5] underline underline-offset-2 focus-visible:outline-3 focus-visible:outline-offset-[3px] focus-visible:outline-[#a5b4fc] max-[760px]:order-4 max-[760px]:mt-[10px] max-[760px]:no-underline"
            href="/calendar"
          >
            Lihat jadwal lengkap <span aria-hidden="true">›</span>
          </Link>
        </section>

        <section
          className="min-w-0 rounded-xl border border-[#dbe4ef] bg-white px-6 py-[22px] max-[760px]:px-[17px] max-[760px]:py-[19px]"
          id="decisions"
        >
          <div className="flex items-center justify-between gap-4">
            <h2 className="m-0 text-base font-bold tracking-[-0.25px]">
              Butuh keputusanmu
            </h2>
            <span className="whitespace-nowrap text-xs font-semibold text-[#475569]">
              {summary?.pending_actions.length ?? 0} kartu usulan
            </span>
          </div>

          {!summary ? (
            <p className="mt-5 text-xs text-[#64748b]">Memuat usulan...</p>
          ) : summary.pending_actions.length === 0 ? (
            <div className="mt-5 rounded-[9px] border border-[#dbe4ef] bg-[#f8fafc] px-4 py-4 text-xs leading-5 text-[#475569]">
              Tidak ada usulan yang menunggu persetujuan. Kirim brief baru di
              Ruang Agen untuk memulai analisis.
            </div>
          ) : (
            <div className="mt-5 flex flex-col gap-3">
              {summary.pending_actions.slice(0, 2).map((action) => {
                const jobId =
                  typeof action.payload?.job_id === "string"
                    ? action.payload.job_id
                    : undefined;
                const desc =
                  typeof action.pratinjau?.ringkasan === "string"
                    ? action.pratinjau.ringkasan
                    : action.tipe_aksi === "client_reply"
                      ? "Draf balasan klien siap ditinjau sebelum disimpan atau disalin ke WhatsApp."
                      : "Usulan baru dari agen siap kamu setujui, ubah, atau tolak.";

                return (
                  <article
                    key={action.id}
                    className="rounded-[9px] border border-[#b7c6ff] bg-[#eef2ff] px-4 pt-[15px] pb-[14px]"
                  >
                    <h3 className="m-0 text-sm font-bold text-[#0f172a]">
                      {action.job_judul ?? "Usulan Agen"}
                    </h3>
                    <p className="mt-[6px] mb-[10px] text-xs leading-[1.55] text-[#475569]">
                      {desc}
                    </p>
                    <div className="flex items-center justify-between gap-3">
                      <span className="rounded border border-[#c7d2fe] bg-white px-[7px] py-[3px] text-[11px] font-bold text-[#4338ca]">
                        {actionBadgeLabel(action.tipe_aksi)}
                      </span>
                      <Link
                        className="touch-target text-[13px] font-semibold text-[#4f46e5] no-underline hover:underline"
                        href={
                          jobId
                            ? `/agent-room?jobId=${jobId}`
                            : `/agent-room?runId=${action.run_id}`
                        }
                      >
                        Tinjau usulan
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <p className="mt-3 mb-0 text-xs leading-[1.6] text-[#475569]">
            Usulan belum menyentuh data job atau kalender sebelum kamu menekan
            Setuju.
          </p>
        </section>
      </div>

      <section
        className="mt-5 min-w-0 rounded-xl border border-[#dbe4ef] bg-white px-6 py-[22px] max-[760px]:mt-[14px] max-[760px]:px-[17px] max-[760px]:py-[19px]"
        id="active-jobs"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="m-0 text-base font-bold tracking-[-0.25px]">
            Job aktif
          </h2>
          <Link
            className="touch-target whitespace-nowrap text-[13px] font-semibold text-[#4f46e5] underline underline-offset-2"
            href="/jobs"
          >
            Buka papan job
          </Link>
        </div>

        <div className="mt-5 overflow-x-auto max-[760px]:hidden">
          <table className="w-full min-w-[600px] border-collapse text-left">
            <thead>
              <tr>
                <th
                  className="w-[46%] border-b border-[#dbe4ef] py-[10px] text-xs font-bold text-[#475569]"
                  scope="col"
                >
                  Job
                </th>
                <th
                  className="border-b border-[#dbe4ef] py-[10px] text-xs font-bold text-[#475569]"
                  scope="col"
                >
                  Status
                </th>
                <th
                  className="border-b border-[#dbe4ef] py-[10px] text-xs font-bold text-[#475569]"
                  scope="col"
                >
                  Harga
                </th>
                <th
                  className="border-b border-[#dbe4ef] py-[10px] text-xs font-bold text-[#475569]"
                  scope="col"
                >
                  Deadline
                </th>
              </tr>
            </thead>
            <tbody>
              {(summary?.active_jobs ?? []).map((job) => (
                <tr key={job.id}>
                  <td className="border-b border-[#dbe4ef] py-[14px] text-[13px] text-[#475569]">
                    <span className="mb-[3px] block text-xs text-[#475569]">
                      {job.klien}
                    </span>
                    <Link
                      href={`/jobs/${job.id}`}
                      className="block text-sm font-bold text-[#0f172a] no-underline hover:text-[#4f46e5]"
                    >
                      {job.judul}
                    </Link>
                  </td>
                  <td className="border-b border-[#dbe4ef] py-[14px] text-[13px] text-[#475569]">
                    <span
                      className={`inline-block rounded px-[10px] py-[6px] text-[11px] font-bold text-white shadow-[2px_3px_0_#111827] ${
                        job.status === "dikerjakan"
                          ? "bg-[#1d4ed8] shadow-[2px_3px_0_#1e3a8a]"
                          : "bg-[#374151]"
                      }`}
                    >
                      {statusLabel(job.status)}
                    </span>
                    {job.has_conflict && (
                      <span className="ml-2 inline-block rounded border border-[#fecaca] bg-[#fef2f2] px-2 py-1 text-[11px] font-semibold text-[#b91c1c]">
                        {job.conflict_label ?? "Bentrok"}
                      </span>
                    )}
                  </td>
                  <td className="border-b border-[#dbe4ef] py-[14px] text-[13px] text-[#0f172a]">
                    <span className="font-bold">{formatPriceRange(job)}</span>
                  </td>
                  <td className="border-b border-[#dbe4ef] py-[14px] text-[13px] whitespace-nowrap text-[#475569]">
                    {formatDeadline(job.deadline_disepakati ?? job.deadline_klien)}
                  </td>
                </tr>
              ))}
              {summary && summary.active_jobs.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-sm text-[#64748b]">
                    Belum ada job aktif. Tambah job manual di Papan Job atau mulai di Ruang Agen.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="mt-3 hidden flex-col gap-3 max-[760px]:flex">
          {(summary?.active_jobs ?? []).slice(0, 3).map((job) => (
            <article key={job.id} className="border-t border-[#dbe4ef] pt-3">
              <div className="flex items-center justify-between gap-3">
                <p className="m-0 text-xs text-[#475569]">{job.klien}</p>
                <span className="rounded-md bg-[#eef2ff] px-2 py-1 text-[11px] font-semibold text-[#3730a3]">
                  {statusLabel(job.status)}
                </span>
              </div>
              <Link
                href={`/jobs/${job.id}`}
                className="touch-target mt-1 block text-sm font-bold text-[#0f172a] no-underline"
              >
                {job.judul}
              </Link>
              <div className="mt-2 flex justify-between gap-3 text-xs">
                <span className="text-[#475569]">Harga</span>
                <strong>{formatPriceRange(job)}</strong>
              </div>
              <div className="mt-1 flex justify-between gap-3 text-xs">
                <span className="text-[#475569]">Deadline</span>
                <strong>{formatDeadline(job.deadline_disepakati ?? job.deadline_klien)}</strong>
              </div>
            </article>
          ))}
          {summary && summary.active_jobs.length === 0 && (
            <p className="m-0 py-4 text-center text-sm text-[#64748b]">
              Belum ada job aktif.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
