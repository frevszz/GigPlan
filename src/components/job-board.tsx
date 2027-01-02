"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Briefcase, CheckCircle2, Plus, RotateCcw, X } from "lucide-react";
import type { Job, JobBlock } from "@/types";
import Button from "@/components/ui/button";

type EnrichedJob = Job & {
  next_block?: JobBlock | null;
  has_conflict?: boolean;
  conflict_label?: string;
};

type Filter = "active" | "completed";

function formatPrice(job: Job): string {
  const fmt = (n: number) => `Rp${Math.round(n).toLocaleString("id-ID")}`;
  if (job.harga_final != null) return fmt(job.harga_final);
  if (job.harga_min != null && job.harga_maks != null) {
    return `${fmt(job.harga_min)}-${fmt(job.harga_maks)}`;
  }
  if (job.harga_min != null) return fmt(job.harga_min);
  return "Belum ditentukan";
}

function formatDateId(iso: string | null): string {
  if (!iso) return "Belum ditentukan";
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(iso));
}

function formatBlockLabel(block: JobBlock): string {
  const d = new Date(block.mulai);
  const e = new Date(block.selesai);
  const dayDate = new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Jakarta",
  }).format(d);
  const hm = (dt: Date) =>
    new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: "Asia/Jakarta",
    }).format(dt);
  return `Blok berikutnya: ${dayDate} · ${hm(d)}-${hm(e)}`;
}

export default function JobBoard() {
  const [filter, setFilter] = useState<Filter>("active");
  const [jobs, setJobs] = useState<EnrichedJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addingJob, setAddingJob] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [client, setClient] = useState("");
  const [clientContact, setClientContact] = useState("");
  const [name, setName] = useState("");
  const [briefText, setBriefText] = useState("");
  const [deadline, setDeadline] = useState("");
  const [price, setPrice] = useState("");
  const [hours, setHours] = useState("6");
  const [addCalendarBlocks, setAddCalendarBlocks] = useState(true);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/jobs");
      const json = await res.json();
      if (res.ok && Array.isArray(json.data)) {
        setJobs(json.data as EnrichedJob[]);
        setError(null);
      } else {
        setError(json.error?.message ?? "Gagal memuat daftar job.");
      }
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/jobs")
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (ok && Array.isArray(json.data)) {
          setJobs(json.data as EnrichedJob[]);
          setError(null);
        } else {
          setError(json.error?.message ?? "Gagal memuat daftar job.");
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
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (addingJob && !dialog.open) {
      if (window.matchMedia("(max-width: 760px)").matches) {
        dialog.setAttribute("open", "");
      } else {
        dialog.showModal();
      }
    }
    if (!addingJob && dialog.open) dialog.close();
  }, [addingJob]);

  const activeJobs = jobs.filter(
    (j) => j.status !== "selesai" && j.status !== "ditolak",
  );
  const completedJobs = jobs.filter(
    (j) => j.status === "selesai" || j.status === "ditolak",
  );
  const currentJobs = filter === "active" ? activeJobs : completedJobs;

  function closeForm() {
    setAddingJob(false);
    setClient("");
    setClientContact("");
    setName("");
    setBriefText("");
    setDeadline("");
    setPrice("");
    setHours("6");
    setAddCalendarBlocks(true);
  }

  async function handleAddJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedClient = client.trim();
    const trimmedName = name.trim();
    if (!trimmedClient || !trimmedName || !deadline) return;

    setSubmitting(true);
    try {
      const parsedPrice = price ? Number(price) : null;
      const parsedHours = hours ? Number(hours) : null;
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          klien: trimmedClient,
          kontak_klien: clientContact.trim(),
          judul: trimmedName,
          status: addCalendarBlocks ? "dikerjakan" : "brief",
          brief_text: briefText.trim(),
          jam_estimasi: parsedHours && parsedHours > 0 ? parsedHours : null,
          harga_final: parsedPrice,
          harga_min: parsedPrice,
          harga_maks: parsedPrice,
          deadline_klien: `${deadline}T17:00:00+07:00`,
          deadline_disepakati: `${deadline}T17:00:00+07:00`,
          auto_schedule: addCalendarBlocks,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Gagal menyimpan job baru.");
        return;
      }
      closeForm();
      setFilter("active");
      await loadJobs();
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleJobComplete(job: EnrichedJob) {
    const nextStatus = job.status === "selesai" ? "dikerjakan" : "selesai";
    const res = await fetch(`/api/jobs/${job.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      await loadJobs();
    }
  }

  return (
    <main className="mobile-app-main mx-auto w-[calc(100%-48px)] max-w-[1152px] pt-8 pb-10 max-[760px]:w-[calc(100%-40px)] max-[760px]:pt-3 max-[760px]:pb-28">
      <div className="flex items-center justify-between gap-6 max-[600px]:items-start">
        <div>
          <h1 className="m-0 text-[30px] leading-tight font-bold tracking-[-1px]">
            Papan Job
          </h1>
          <p className="mt-[7px] mb-0 max-w-[640px] text-sm leading-[1.6] text-[#475569]">
            Pantau job aktif dan yang sudah selesai. Tambah job manual untuk
            langsung masuk ke Kalender, atau bahas brief bersama agen AI di
            Ruang Agen.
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

      {error && (
        <div className="mt-4 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm text-[#b91c1c]">
          {error}
        </div>
      )}

      <dialog
        aria-modal="true"
        className="mobile-job-dialog fixed inset-0 m-auto max-h-[calc(100vh-32px)] w-[calc(100%-32px)] max-w-[746px] overflow-y-auto rounded-2xl border border-[#dbe4ef] bg-white p-0 shadow-2xl backdrop:bg-[#0f172a]/50"
        onCancel={(event) => {
          event.preventDefault();
          closeForm();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") closeForm();
        }}
        onClick={(event) => {
          if (event.target === dialogRef.current) closeForm();
        }}
        ref={dialogRef}
      >
        <form
          className="p-8 max-[600px]:p-5 max-[760px]:pt-[72px]"
          onSubmit={handleAddJob}
          aria-labelledby="add-job-title"
        >
          <Link
            href="/jobs"
            className="touch-target mb-4 hidden text-[13px] font-semibold text-[#3730a3] no-underline max-[760px]:inline-block"
            onClick={closeForm}
          >
            ‹ Kembali
          </Link>
          <div className="flex items-center justify-between gap-4">
            <h2
              className="m-0 text-[22px] font-bold tracking-[-0.4px] text-[#0f172a] max-[760px]:text-[32px]"
              id="add-job-title"
            >
              Tambah job baru
            </h2>
            <Button
              aria-label="Tutup form"
              className="h-11 gap-2 rounded-lg px-3 text-sm max-[760px]:hidden"
              onClick={closeForm}
              variant="outline"
            >
              <X size={16} aria-hidden="true" />
              Tutup
            </Button>
          </div>

          <p className="mt-2 mb-5 hidden text-[14px] leading-5 text-[#475569] max-[760px]:block">
            Job baru masuk ke tampilan “Sedang dikerjakan”. Jika kamu centang blok kerja, jadwalnya langsung masuk ke Kalender.
          </p>
          <p className="mt-3 mb-5 text-sm leading-[1.6] text-[#64748b] max-[760px]:hidden">
            Job disimpan langsung ke backend. Jika opsi kalender dicentang,
            sistem otomatis mencari slot kosong yang bebas jadwal kuliah dan
            masa ujian.
          </p>

          <div className="grid grid-cols-2 gap-x-5 gap-y-4 max-[600px]:grid-cols-1">
            <label className="flex flex-col gap-[7px] text-sm font-semibold text-[#0f172a]">
              Nama klien
              <input
                autoFocus
                className="h-[52px] rounded-lg border border-[#64748b] px-4 text-sm font-normal outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#c7d2fe]"
                onChange={(event) => setClient(event.target.value)}
                required
                placeholder="Misal: Kopi Senja (Nadia)"
                value={client}
              />
            </label>
            <label className="flex flex-col gap-[7px] text-sm font-semibold text-[#0f172a]">
              Nomor / kontak klien
              <input
                className="h-[52px] rounded-lg border border-[#64748b] px-4 text-sm font-normal outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#c7d2fe]"
                onChange={(event) => setClientContact(event.target.value)}
                placeholder="Misal: +62 812-3456-7890"
                value={clientContact}
              />
            </label>
            <label className="col-span-2 flex flex-col gap-[7px] text-sm font-semibold text-[#0f172a] max-[600px]:col-span-1">
              Judul job
              <input
                className="h-[52px] rounded-lg border border-[#64748b] px-4 text-sm font-normal outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#c7d2fe]"
                onChange={(event) => setName(event.target.value)}
                required
                placeholder="Misal: Landing page promo menu musiman"
                value={name}
              />
            </label>
            <label className="col-span-2 flex flex-col gap-[7px] text-sm font-semibold text-[#0f172a] max-[600px]:col-span-1">
              Ringkasan brief (opsional)
              <textarea
                rows={3}
                className="rounded-lg border border-[#64748b] px-4 py-3 text-sm font-normal outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#c7d2fe]"
                onChange={(event) => setBriefText(event.target.value)}
                placeholder="Tempel ringkasan pekerjaan dari chat klien..."
                value={briefText}
              />
            </label>
            <label className="flex flex-col gap-[7px] text-sm font-semibold text-[#0f172a]">
              Deadline klien
              <input
                className="h-[52px] rounded-lg border border-[#64748b] px-4 text-sm font-normal outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#c7d2fe]"
                onChange={(event) => setDeadline(event.target.value)}
                required
                type="date"
                value={deadline}
              />
            </label>
            <label className="flex flex-col gap-[7px] text-sm font-semibold text-[#0f172a]">
              Harga (opsional)
              <span className="flex h-[52px] overflow-hidden rounded-lg border border-[#64748b] focus-within:border-[#4f46e5] focus-within:ring-2 focus-within:ring-[#c7d2fe]">
                <span className="grid w-[52px] shrink-0 place-items-center border-r border-[#dbe4ef] bg-[#f1f5f9] text-sm font-normal">
                  Rp
                </span>
                <input
                  className="min-w-0 flex-1 px-3 text-sm font-normal outline-none"
                  min="0"
                  onChange={(event) => setPrice(event.target.value)}
                  step="1000"
                  type="number"
                  value={price}
                />
              </span>
            </label>
            <label className="col-span-2 flex flex-col gap-[7px] text-sm font-semibold text-[#0f172a] max-[600px]:col-span-1">
              Estimasi durasi kerja (jam)
              <input
                className="h-[52px] rounded-lg border border-[#64748b] px-4 text-sm font-normal outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#c7d2fe]"
                min="1"
                max="200"
                onChange={(event) => setHours(event.target.value)}
                type="number"
                value={hours}
              />
            </label>
          </div>

          <label className="mt-5 flex min-h-[54px] cursor-pointer items-center gap-3 rounded-lg border border-[#dbe4ef] bg-[#f8fafc] px-3 text-sm font-semibold text-[#0f172a]">
            <input
              checked={addCalendarBlocks}
              className="size-5 accent-[#4f46e5]"
              onChange={(event) => setAddCalendarBlocks(event.target.checked)}
              type="checkbox"
            />
            Otomatis jadwalkan blok kerja kosong ke Kalender
          </label>

          <div className="mt-5 flex flex-wrap gap-3 max-[760px]:flex-col">
            <Button
              className="h-[48px] rounded-lg px-[18px] text-sm max-[760px]:w-full"
              disabled={submitting}
              type="submit"
              variant="primary"
            >
              {submitting ? "Menyimpan..." : "Simpan job"}
            </Button>
            <Button
              className="h-[48px] rounded-lg px-[18px] text-sm max-[760px]:w-full"
              onClick={closeForm}
              variant="outline"
            >
              Batal
            </Button>
          </div>
        </form>
      </dialog>

      <div className="mt-6 inline-flex max-[760px]:flex max-[760px]:w-full">
        <Button
          className="rounded-l-lg px-[15px] py-[11px] text-sm max-[760px]:flex-1"
          onClick={() => setFilter("active")}
          variant={filter === "active" ? "tab-active" : "tab"}
          aria-pressed={filter === "active"}
        >
          Sedang dikerjakan {activeJobs.length}
        </Button>
        <Button
          className="-ml-px rounded-r-lg px-[15px] py-[11px] text-sm max-[760px]:flex-1"
          onClick={() => setFilter("completed")}
          variant={filter === "completed" ? "tab-active" : "tab"}
          aria-pressed={filter === "completed"}
        >
          Selesai {completedJobs.length}
        </Button>
      </div>

      {loading ? (
        <p className="mt-6 text-sm text-[#64748b]">Memuat daftar job...</p>
      ) : currentJobs.length === 0 ? (
        <div className="mt-6 rounded-xl border border-[#dbe4ef] bg-white p-6 text-sm text-[#475569]">
          Belum ada job pada tab ini.
        </div>
      ) : (
        <div className="mt-[18px] grid grid-cols-2 gap-4 max-[760px]:grid-cols-1">
          {currentJobs.map((job) => {
            const isDone = job.status === "selesai";
            const isInProgress = job.status === "dikerjakan";
            return (
              <article
                className="flex min-h-[250px] flex-col rounded-xl border border-[#dbe4ef] bg-white px-[18px] pt-4 pb-[18px] max-[760px]:min-h-0 max-[760px]:px-[15px] max-[760px]:py-[14px]"
                key={job.id}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="m-0 text-xs font-semibold text-[#475569]">
                      {job.klien}
                      {job.kontak_klien ? ` · ${job.kontak_klien}` : ""}
                    </p>
                    <h2 className="mt-[8px] mb-0 text-base font-bold tracking-[-0.2px] text-[#0f172a]">
                      {job.judul}
                    </h2>
                  </div>
                  <span
                    className={`mobile-job-status shrink-0 rounded px-[10px] py-[6px] text-xs font-bold text-white shadow-[2px_3px_0_#111827] ${
                      isDone
                        ? "bg-[#15803d] shadow-[2px_3px_0_#14532d]"
                        : isInProgress
                          ? "bg-[#1d4ed8] shadow-[2px_3px_0_#1e3a8a]"
                          : "bg-[#374151]"
                    }`}
                    data-status={job.status}
                  >
                    {isDone
                      ? "Selesai"
                      : isInProgress
                        ? "Sedang dikerjakan"
                        : "Perencanaan"}
                  </span>
                </div>

                <div className="mt-[14px] border-t border-[#dbe4ef] pt-[12px]">
                  <div className="flex items-center justify-between gap-4 text-[13px]">
                    <span className="text-[#475569]">Harga</span>
                    <span className="text-right font-bold text-[#0f172a]">
                      {formatPrice(job)}
                    </span>
                  </div>
                  <div className="mt-[10px] flex items-center justify-between gap-4 text-[13px]">
                    <span className="text-[#475569]">Deadline</span>
                    <span className="text-right font-bold text-[#0f172a]">
                      {formatDateId(job.deadline_disepakati ?? job.deadline_klien)}
                    </span>
                  </div>
                </div>

                <div className="mt-[14px] min-h-[22px] text-xs text-[#475569]">
                  {job.has_conflict ? (
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-[#b91c1c] bg-[#fef2f2] px-[7px] py-[3px] font-semibold text-[#b91c1c]">
                        {job.conflict_label ?? "Bentrok"}
                      </span>
                      <span>
                        Deadline beririsan dengan jadwal ujian/libur.
                      </span>
                    </span>
                  ) : job.next_block ? (
                    formatBlockLabel(job.next_block)
                  ) : isDone ? (
                    "Pekerjaan selesai"
                  ) : (
                    "Belum ada blok kerja aktif di kalender"
                  )}
                </div>

                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
                  <div className="flex items-center gap-4">
                    <Link
                      className="touch-target text-[13px] font-semibold text-[#4f46e5] underline underline-offset-2"
                      href={`/jobs/${job.id}`}
                    >
                      Detail job
                    </Link>
                    <Link
                      className="touch-target text-[13px] font-semibold text-[#475569] no-underline hover:text-[#0f172a] hover:underline"
                      href={`/agent-room?jobId=${job.id}`}
                    >
                      Bahas di Ruang Agen
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleJobComplete(job)}
                    className="touch-target inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#dbe4ef] bg-[#f8fafc] px-3 py-1.5 text-xs font-semibold text-[#0f172a] hover:bg-[#eef2ff] hover:text-[#3730a3]"
                  >
                    {isDone ? (
                      <>
                        <RotateCcw size={13} aria-hidden="true" />
                        Aktifkan lagi
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={13} aria-hidden="true" />
                        Tandai selesai
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
