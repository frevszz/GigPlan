"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Briefcase, Plus, X } from "lucide-react";
import Button from "@/components/ui/button";
import {
  formatDateInput,
  getWeekInfo,
} from "@/lib/dashboard-date";
import { activeJobs, completedJobs, type GigJob } from "@/lib/job-data";

type Filter = "active" | "completed";

export default function JobBoard() {
  const [now, setNow] = useState<Date | null>(null);
  const [filter, setFilter] = useState<Filter>("active");
  const [addingJob, setAddingJob] = useState(false);
  const [client, setClient] = useState("");
  const [name, setName] = useState("");
  const [deadline, setDeadline] = useState("");
  const [price, setPrice] = useState("");
  const [addCalendarBlocks, setAddCalendarBlocks] = useState(false);
  const [newJobs, setNewJobs] = useState<GigJob[]>([]);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const updateNow = () => setNow(new Date());
    updateNow();
    const interval = setInterval(updateNow, 60_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (addingJob && !dialog.open) dialog.showModal();
    if (!addingJob && dialog.open) dialog.close();
  }, [addingJob]);

  const week = now ? getWeekInfo(now) : null;
  const currentJobs =
    filter === "active" ? [...newJobs, ...activeJobs] : completedJobs;

  function addJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const newClient = client.trim();
    const newName = name.trim();
    if (!newClient || !newName || !deadline) return;

    setNewJobs((jobs) => [
      {
        client: newClient,
        name: newName,
        status: "Perencanaan",
        price: price
          ? `Rp${new Intl.NumberFormat("id-ID").format(Number(price))}`
          : "Belum ditentukan",
        deadlineOffset: 10,
        deadlineDate: deadline,
        note: addCalendarBlocks
          ? "Blok kerja ditandai untuk Kalender (pratinjau lokal)"
          : "Job baru · data lokal",
        addCalendarBlocks,
      },
      ...jobs,
    ]);
    setFilter("active");
    setAddingJob(false);
    setClient("");
    setName("");
    setDeadline("");
    setPrice("");
    setAddCalendarBlocks(false);
  }

  function closeForm() {
    setAddingJob(false);
    setClient("");
    setName("");
    setDeadline("");
    setPrice("");
    setAddCalendarBlocks(false);
  }

  return (
    <main className="mx-auto w-[calc(100%-48px)] max-w-[1152px] pt-8 pb-10 max-[760px]:w-[calc(100%-32px)]">
      <div className="flex items-center justify-between gap-6 max-[600px]:items-start">
        <div>
          <h1 className="m-0 text-[30px] leading-tight font-bold tracking-[-1px]">
            Papan Job
          </h1>
          <p className="mt-[7px] mb-0 max-w-[640px] text-sm leading-[1.6] text-[#475569]">
            Lihat job yang sedang dikerjakan dan yang sudah selesai. Tambah job
            manual, atau minta agen menyiapkan job dari brief.
          </p>
        </div>
        <Button
          className="h-11 shrink-0 gap-2 rounded-lg px-4 text-sm max-[600px]:px-3"
          onClick={() => setAddingJob(true)}
          variant="primary"
        >
          <Briefcase size={16} aria-hidden="true" />
          <span className="max-[600px]:hidden">Tambah job</span>
          <Plus className="min-[601px]:hidden" size={16} aria-hidden="true" />
        </Button>
      </div>

      <dialog
        className="fixed inset-0 m-auto max-h-[calc(100vh-32px)] w-[calc(100%-32px)] max-w-[746px] overflow-y-auto rounded-2xl border border-[#dbe4ef] bg-white p-0 shadow-2xl backdrop:bg-[#0f172a]/50"
        onCancel={(event) => {
          event.preventDefault();
          closeForm();
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) closeForm();
        }}
        ref={dialogRef}
      >
        <form
          className="p-8 max-[600px]:p-5"
          onSubmit={addJob}
          aria-labelledby="add-job-title"
        >
          <div className="flex items-center justify-between gap-4">
            <h2
              className="m-0 text-[22px] font-bold tracking-[-0.4px] text-[#0f172a]"
              id="add-job-title"
            >
              Tambah job baru
            </h2>
            <Button
              aria-label="Tutup form"
              className="h-11 gap-2 rounded-lg px-3 text-sm"
              onClick={closeForm}
              variant="outline"
            >
              <X size={16} aria-hidden="true" />
              Tutup
            </Button>
          </div>

          <p className="mt-4 mb-5 text-sm leading-[1.6] text-[#64748b]">
            Job baru masuk ke tampilan Sedang dikerjakan. Blok kerja yang
            dicentang ditandai untuk Kalender dalam pratinjau lokal.
          </p>

          <div className="grid grid-cols-2 gap-x-5 gap-y-5 max-[600px]:grid-cols-1">
            <label className="col-span-2 flex flex-col gap-[7px] text-sm font-semibold text-[#0f172a] max-[600px]:col-span-1">
              Nama klien
              <input
                autoFocus
                className="h-[60px] rounded-lg border border-[#64748b] px-4 text-sm font-normal outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#c7d2fe]"
                onChange={(event) => setClient(event.target.value)}
                required
                value={client}
              />
            </label>
            <label className="col-span-2 flex flex-col gap-[7px] text-sm font-semibold text-[#0f172a] max-[600px]:col-span-1">
              Judul job
              <input
                className="h-[60px] rounded-lg border border-[#64748b] px-4 text-sm font-normal outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#c7d2fe]"
                onChange={(event) => setName(event.target.value)}
                required
                value={name}
              />
            </label>
            <label className="flex flex-col gap-[7px] text-sm font-semibold text-[#0f172a]">
              Deadline klien
              <input
                className="h-[60px] rounded-lg border border-[#64748b] px-4 text-sm font-normal outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#c7d2fe]"
                onChange={(event) => setDeadline(event.target.value)}
                required
                type="date"
                value={deadline}
              />
            </label>
            <label className="flex flex-col gap-[7px] text-sm font-semibold text-[#0f172a]">
              Harga (opsional)
              <span className="flex h-[60px] overflow-hidden rounded-lg border border-[#64748b] focus-within:border-[#4f46e5] focus-within:ring-2 focus-within:ring-[#c7d2fe]">
                <span className="grid w-[52px] shrink-0 place-items-center border-r border-[#dbe4ef] bg-[#f1f5f9] text-sm font-normal">
                  Rp
                </span>
                <input
                  className="min-w-0 flex-1 px-3 text-sm font-normal outline-none"
                  min="0"
                  onChange={(event) => setPrice(event.target.value)}
                  step="1"
                  type="number"
                  value={price}
                />
              </span>
            </label>
          </div>

          <label className="mt-5 flex min-h-[60px] cursor-pointer items-center gap-3 rounded-lg border border-[#dbe4ef] bg-[#f8fafc] px-3 text-sm font-semibold text-[#0f172a]">
            <input
              checked={addCalendarBlocks}
              className="size-5 accent-[#4f46e5]"
              onChange={(event) => setAddCalendarBlocks(event.target.checked)}
              type="checkbox"
            />
            Tambahkan blok kerja ke kalender
          </label>

          <div className="mt-5 flex flex-wrap gap-3">
            <Button
              className="h-[50px] rounded-lg px-[18px] text-sm"
              type="submit"
              variant="primary"
            >
              Simpan job
            </Button>
            <Button
              className="h-[50px] rounded-lg px-[18px] text-sm"
              onClick={closeForm}
              variant="outline"
            >
              Batal
            </Button>
          </div>
        </form>
      </dialog>

      <div className="mt-6 inline-flex">
        <Button
          className="rounded-l-lg px-[15px] py-[11px] text-sm"
          onClick={() => setFilter("active")}
          variant={filter === "active" ? "tab-active" : "tab"}
          aria-pressed={filter === "active"}
        >
          Sedang dikerjakan {activeJobs.length + newJobs.length}
        </Button>
        <Button
          className="-ml-px rounded-r-lg px-[15px] py-[11px] text-sm"
          onClick={() => setFilter("completed")}
          variant={filter === "completed" ? "tab-active" : "tab"}
          aria-pressed={filter === "completed"}
        >
          Selesai {completedJobs.length}
        </Button>
      </div>

      <div className="mt-[18px] grid grid-cols-2 gap-4 max-[760px]:grid-cols-1">
        {currentJobs.map((job) => (
          <article
            className="min-h-[257px] rounded-xl border border-[#dbe4ef] bg-white px-[18px] pt-4 pb-[18px]"
            key={`${job.client}-${job.name}`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="m-0 text-xs font-semibold text-[#475569]">
                  {job.client}
                </p>
                <h2 className="mt-[10px] mb-0 text-base font-bold tracking-[-0.2px] text-[#0f172a]">
                  {job.name}
                </h2>
              </div>
              <span
                className={`shrink-0 rounded px-[10px] py-[6px] text-xs font-bold text-white shadow-[2px_3px_0_#111827] ${
                  job.inProgress
                    ? "bg-[#1d4ed8] shadow-[2px_3px_0_#1e3a8a]"
                    : "bg-[#374151]"
                }`}
              >
                {job.status}
              </span>
            </div>

            <div className="mt-[14px] border-t border-[#dbe4ef] pt-[12px]">
              <div className="flex items-center justify-between gap-4 text-[13px]">
                <span className="text-[#475569]">Harga</span>
                <span className="text-right font-bold text-[#0f172a]">
                  {job.price}
                </span>
              </div>
              <div className="mt-[10px] flex items-center justify-between gap-4 text-[13px]">
                <span className="text-[#475569]">Deadline</span>
                <span className="text-right font-bold text-[#0f172a]">
                  {job.deadlineDate
                    ? formatDateInput(job.deadlineDate)
                    : (week?.dateAfter(job.deadlineOffset) ?? "Memuat...")}
                </span>
              </div>
            </div>

            <div className="mt-[14px] min-h-[22px] text-xs text-[#475569]">
              {job.conflict && week ? (
                <span className="flex flex-wrap items-center gap-2">
                  <span className="rounded border border-[#b91c1c] bg-[#fef2f2] px-[7px] py-[3px] font-semibold text-[#b91c1c]">
                    Bentrok UAS
                  </span>
                  <span>
                    Deadline {week.dateAfter(0)} bentrok masa UAS{" "}
                    {week.dateAfter(0)}–{week.dateAfter(2)}
                  </span>
                </span>
              ) : job.nextBlock && week ? (
                `Blok berikutnya: ${week.days[5]?.label}, ${week.dateAfter(5)} · 13.00–16.00`
              ) : (
                job.note
              )}
            </div>

            <Link
              className="mt-[13px] inline-block text-[13px] font-semibold text-[#4f46e5] underline underline-offset-2 focus-visible:outline-3 focus-visible:outline-offset-[3px] focus-visible:outline-[#a5b4fc]"
              href="/agent-room"
            >
              Buka job
            </Link>
          </article>
        ))}
      </div>

      <footer className="mt-[55px] border-t border-[#dbe4ef] pt-[18px] text-xs leading-5 text-[#475569]">
        Prototipe desain GigPlan. Semua nama, angka, dan jadwal adalah data
        dummy sintetis. Login dan aksi agen disimulasikan di peramban.
      </footer>
    </main>
  );
}
