"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getWeekInfo } from "@/lib/dashboard-date";
import { activeJobs } from "@/lib/job-data";

const capacityDays = [
  { detail: "UAS", hours: "0 jam", type: "exam" },
  { detail: "UAS", hours: "0 jam", type: "exam" },
  { detail: "UAS", hours: "0 jam", type: "exam" },
  { detail: "", hours: "0/3" },
  { detail: "", hours: "0/3" },
  { detail: "", hours: "3/3", type: "booked" },
];

export default function Dashboard() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const updateNow = () => setNow(new Date());
    updateNow();
    const interval = setInterval(updateNow, 60_000);
    return () => clearInterval(interval);
  }, []);

  const week = now ? getWeekInfo(now) : null;

  return (
    <main
      className="relative mx-auto w-[calc(100%-48px)] max-w-[1152px] px-0 pt-8 pb-10 max-[760px]:w-[calc(100%-32px)] max-[760px]:pt-[26px]"
      id="dashboard"
    >
      <div className="mb-[25px]">
        <h1 className="m-0 text-[30px] leading-tight font-bold tracking-[-1.1px] max-[420px]:text-[26px]">
          Ringkasan minggu ini
        </h1>
        <p className="mt-[7px] mb-0 text-sm leading-[1.5] text-[#475569]">
          {week
            ? `${week.range} · pukul ${week.time} WIB (Asia/Jakarta).`
            : "Memuat tanggal dan waktu..."}{" "}
          Angka di halaman ini data dummy sintetis.
        </p>
      </div>

      <div className="grid grid-cols-[1.55fr_1fr] items-start gap-5 max-[760px]:grid-cols-1">
        <section
          className="min-w-0 rounded-xl border border-[#dbe4ef] bg-white px-6 py-[22px] max-[760px]:px-[17px] max-[760px]:py-[19px]"
          id="weekly-capacity"
        >
          <div className="flex items-center justify-between gap-4">
            <h2 className="m-0 text-base font-bold tracking-[-0.25px]">
              Kapasitas minggu ini
            </h2>
            <span className="whitespace-nowrap text-xs font-semibold text-[#475569]">
              {week?.range ?? "Memuat..."}
            </span>
          </div>

          <p className="mt-5 mb-2 text-sm text-[#475569]">
            <strong className="mr-[3px] text-base text-[#0f172a]">3</strong>{" "}
            dari 9 jam kapasitas
          </p>
          <p className="mt-0 mb-[23px] min-h-[21px] text-[13px] leading-[1.5] text-[#475569] max-[760px]:mb-[17px]">
            Masa UAS di awal minggu menutup kapasitas tiga hari. Sisa 6 jam
            tersedia dari Kamis sampai Sabtu.
          </p>

          <div className="grid grid-cols-6 gap-[11px] max-[760px]:gap-[7px] max-[420px]:gap-[5px]">
            {capacityDays.map(({ detail, hours, type }, index) => (
              <div className="min-w-0 text-xs text-[#475569]" key={index}>
                <span className="mb-2 flex items-center gap-1 font-bold max-[420px]:text-[10px]">
                  {week?.days[index]?.label ?? ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab"][index]}
                  {week && (
                    <span className="font-normal text-[#64748b]">
                      {week.days[index]?.date}
                    </span>
                  )}
                </span>
                <span
                  className={`grid h-[62px] place-items-center rounded-[5px] border text-[11px] font-bold max-[760px]:h-[54px] max-[760px]:text-[10px] ${
                    type === "exam"
                      ? "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]"
                      : type === "booked"
                        ? "border-[#4f46e5] bg-[#4f46e5] text-white"
                        : "border-[#dbe4ef] bg-[#f1f5f9] text-[#475569]"
                  }`}
                >
                  {detail}
                </span>
                <span className="mt-[9px] block whitespace-nowrap max-[760px]:text-[11px]">
                  {hours}
                </span>
              </div>
            ))}
          </div>

          <Link
            className="mt-[29px] inline-block text-[13px] font-semibold text-[#4f46e5] underline underline-offset-2 focus-visible:outline-3 focus-visible:outline-offset-[3px] focus-visible:outline-[#a5b4fc]"
            href="/#weekly-capacity"
          >
            Lihat jadwal lengkap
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
              2 kartu usulan
            </span>
          </div>

          <article className="mt-5 rounded-[9px] border border-[#b7c6ff] bg-[#eef2ff] px-4 pt-[17px] pb-[15px]">
            <h3 className="m-0 text-sm font-bold">
              Landing page Kopi Senja
            </h3>
            <p className="mt-[7px] mb-[10px] text-xs leading-[1.55] text-[#475569]">
              Deadline klien {week?.dateAfter(0) ?? "..."} bentrok masa UAS.
              Agen mengusulkan 6 blok kerja dan deadline{" "}
              {week?.dateAfter(10) ?? "..."}.
            </p>
            <div className="flex items-center justify-between gap-3">
              <span className="rounded border border-[#c7d2fe] bg-white px-[7px] py-[3px] text-[11px] font-bold text-[#4338ca]">
                Usulan jadwal
              </span>
              <Link
                className="text-[13px] font-semibold text-[#4f46e5] no-underline focus-visible:outline-3 focus-visible:outline-offset-[3px] focus-visible:outline-[#a5b4fc]"
                href="/agent-room"
              >
                Tinjau usulan
              </Link>
            </div>
          </article>

          <p className="mt-3 mb-0 text-xs leading-[1.6] text-[#475569]">
            Usulan belum menyentuh data job atau kalender sebelum menekan
            Setuju.
          </p>
        </section>
      </div>

      <section
        className="mt-5 min-w-0 rounded-xl border border-[#dbe4ef] bg-white px-6 py-[22px] max-[760px]:px-[17px] max-[760px]:py-[19px]"
        id="active-jobs"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="m-0 text-base font-bold tracking-[-0.25px]">Job aktif</h2>
          <Link
            className="whitespace-nowrap text-[13px] font-semibold text-[#4f46e5] underline underline-offset-2 focus-visible:outline-3 focus-visible:outline-offset-[3px] focus-visible:outline-[#a5b4fc]"
            href="/jobs"
          >
            Buka papan job
          </Link>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr>
                <th
                  className="w-[48%] border-b border-[#dbe4ef] py-[10px] text-xs font-bold text-[#475569]"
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
              {activeJobs.map(
                ({
                  client,
                  name,
                  status,
                  price,
                  deadlineOffset,
                  inProgress,
                }) => (
                  <tr key={name}>
                    <td className="border-b border-[#dbe4ef] py-[14px] text-[13px] text-[#475569]">
                      <span className="mb-[3px] block text-xs text-[#475569]">
                        {client}
                      </span>
                      <span className="block text-sm font-bold text-[#0f172a]">
                        {name}
                      </span>
                    </td>
                    <td className="border-b border-[#dbe4ef] py-[14px] text-[13px] text-[#475569]">
                      <span
                        className={`inline-block rounded px-[10px] py-[6px] text-[11px] font-bold text-white shadow-[2px_3px_0_#111827] ${
                          inProgress
                            ? "bg-[#1d4ed8] shadow-[2px_3px_0_#1e3a8a]"
                            : "bg-[#374151]"
                        }`}
                      >
                        {status}
                      </span>
                    </td>
                    <td className="border-b border-[#dbe4ef] py-[14px] text-[13px] text-[#0f172a]">
                      <span className="font-bold">{price}</span>
                    </td>
                    <td className="border-b border-[#dbe4ef] py-[14px] text-[13px] whitespace-nowrap text-[#475569]">
                      {week?.dateAfter(deadlineOffset) ?? "Memuat..."}
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
