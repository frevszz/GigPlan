"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Copy, MessageSquare, Phone, Save } from "lucide-react";
import type { ClientDraft, Job, JobBlock, PendingAction } from "@/types";
import Button from "@/components/ui/button";

interface JobDetailPayload {
  job: Job;
  job_blocks: JobBlock[];
  client_drafts: ClientDraft[];
  pending_actions: PendingAction[];
}

function formatRp(n: number | null): string {
  if (n == null) return "Belum ditentukan";
  return `Rp${Math.round(n).toLocaleString("id-ID")}`;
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

export default function JobDetail({ jobId }: { jobId: string }) {
  const [data, setData] = useState<JobDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [contact, setContact] = useState("");
  const [finalPrice, setFinalPrice] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/jobs/${jobId}`);
      const json = await res.json();
      if (!res.ok || !json.data) {
        setError(json.error?.message ?? "Job tidak ditemukan.");
        return;
      }
      const payload = json.data as JobDetailPayload;
      setData(payload);
      setContact(payload.job.kontak_klien ?? "");
      setFinalPrice(
        payload.job.harga_final != null ? String(payload.job.harga_final) : "",
      );
      setError(null);
    } catch {
      setError("Gagal memuat detail job.");
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    let active = true;
    fetch(`/api/jobs/${jobId}`)
      .then((res) => res.json().then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok || !json.data) {
          setError(json.error?.message ?? "Job tidak ditemukan.");
        } else {
          const payload = json.data as JobDetailPayload;
          setData(payload);
          setContact(payload.job.kontak_klien ?? "");
          setFinalPrice(
            payload.job.harga_final != null ? String(payload.job.harga_final) : "",
          );
          setError(null);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("Gagal memuat detail job.");
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [jobId]);

  async function handleSaveMeta(event: FormEvent) {
    event.preventDefault();
    if (!data) return;
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await fetch(`/api/jobs/${jobId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kontak_klien: contact.trim(),
          harga_final: finalPrice ? Number(finalPrice) : null,
        }),
      });
      if (res.ok) {
        setSavedMsg("Detail job diperbarui.");
        await loadDetail();
      }
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus() {
    if (!data) return;
    const nextStatus = data.job.status === "selesai" ? "dikerjakan" : "selesai";
    const res = await fetch(`/api/jobs/${jobId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) await loadDetail();
  }

  async function copyValue(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
    } catch {}
  }

  if (loading) {
    return (
      <main className="mobile-app-main mx-auto w-[calc(100%-40px)] max-w-[1000px] py-8 pb-28">
        <p className="text-sm text-[#64748b]">Memuat detail pekerjaan...</p>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="mobile-app-main mx-auto w-[calc(100%-40px)] max-w-[1000px] py-8 pb-28">
        <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] p-5 text-sm text-[#b91c1c]">
          {error ?? "Job tidak ditemukan."}
        </div>
        <Link
          href="/jobs"
          className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#4f46e5]"
        >
          <ArrowLeft size={16} /> Kembali ke Papan Job
        </Link>
      </main>
    );
  }

  const { job, job_blocks, client_drafts } = data;

  return (
    <main className="mobile-app-main mx-auto w-[calc(100%-48px)] max-w-[1000px] pt-8 pb-12 max-[760px]:w-[calc(100%-40px)] max-[760px]:pt-3 max-[760px]:pb-28">
      <Link
        href="/jobs"
        className="touch-target inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] no-underline hover:text-[#0f172a]"
      >
        <ArrowLeft size={14} /> Kembali ke Papan Job
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4 max-[760px]:mt-5">
        <div>
          <p className="m-0 text-xs font-semibold text-[#475569] max-[760px]:hidden">{job.klien}</p>
          <h1 className="mt-1 mb-0 text-[28px] leading-tight font-bold tracking-[-0.8px] text-[#0f172a] max-[760px]:mt-0 max-[760px]:text-[34px]">
            {job.judul}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2 max-[760px]:hidden">
          <Button
            className="h-10 gap-1.5 rounded-lg px-3.5 text-xs"
            variant="outline"
            onClick={toggleStatus}
          >
            <CheckCircle2 size={14} />
            {job.status === "selesai" ? "Aktifkan lagi" : "Tandai selesai"}
          </Button>
          <Link
            href={`/agent-room?jobId=${job.id}`}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#4f46e5] px-4 text-xs font-semibold text-white no-underline hover:bg-[#4338ca]"
          >
            <MessageSquare size={14} />
            Lanjut ke Ruang Agen
          </Link>
        </div>
      </div>

      <section className="mt-4 hidden rounded-2xl border border-[#dbe4ef] bg-white px-4 py-3 max-[760px]:block">
        <dl className="m-0 flex flex-col gap-2 text-[13px]">
          <div className="flex justify-between gap-3">
            <dt className="text-[#475569]">Klien</dt>
            <dd className="m-0 font-semibold">{job.klien}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[#475569]">Status</dt>
            <dd className="m-0 font-semibold">{job.status}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[#475569]">Deadline klien</dt>
            <dd className="m-0 font-semibold">{formatDateId(job.deadline_klien)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[#475569]">Deadline disepakati</dt>
            <dd className="m-0 font-semibold">{formatDateId(job.deadline_disepakati)}</dd>
          </div>
        </dl>
      </section>

      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-[1.4fr_1fr]">
        <section className="flex flex-col gap-5">
          <div className="rounded-xl border border-[#dbe4ef] bg-white p-6">
            <h2 className="m-0 text-base font-bold text-[#0f172a]">Brief asli</h2>
            <p className="mt-3 mb-0 whitespace-pre-line [overflow-wrap:anywhere] text-sm leading-6 text-[#334155]">
              {job.brief_text || "Belum ada teks brief untuk pekerjaan ini."}
            </p>
          </div>

          <div className="rounded-xl border border-[#dbe4ef] bg-white p-6">
            <h2 className="m-0 text-base font-bold text-[#0f172a]">
              Blok kerja terjadwal ({job_blocks.length})
            </h2>
            {job_blocks.length === 0 ? (
              <p className="mt-3 mb-0 text-sm text-[#64748b]">
                Belum ada blok jadwal aktif. Minta agen menyusun jadwal di Ruang
                Agen.
              </p>
            ) : (
              <ul className="mt-3 mb-0 flex flex-col gap-2 pl-0 list-none">
                {job_blocks.map((blk) => (
                  <li
                    key={blk.id}
                    className="flex items-center justify-between rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-semibold text-[#0f172a]">
                      {new Intl.DateTimeFormat("id-ID", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "Asia/Jakarta",
                      }).format(new Date(blk.mulai))}{" "}
                      -{" "}
                      {new Intl.DateTimeFormat("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "Asia/Jakarta",
                      }).format(new Date(blk.selesai))}{" "}
                      WIB
                    </span>
                    <span className="rounded bg-[#eef2ff] px-2 py-0.5 font-bold text-[#3730a3]">
                      {blk.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {client_drafts.length > 0 && (
            <div className="rounded-xl border border-[#dbe4ef] bg-white p-6">
              <h2 className="m-0 text-base font-bold text-[#0f172a]">
                Draf balasan klien
              </h2>
              <div className="mt-3 flex flex-col gap-3">
                {client_drafts.map((dr) => (
                  <div
                    key={dr.id}
                    className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#3730a3]">{dr.status}</span>
                      <button
                        type="button"
                        onClick={() => copyValue(dr.id, dr.isi)}
                        className="touch-target inline-flex cursor-pointer items-center gap-1 rounded border border-[#cbd5e1] bg-white px-2 py-1 font-semibold text-[#0f172a]"
                      >
                        <Copy size={12} />
                        {copied === dr.id ? "Tersalin" : "Salin"}
                      </button>
                    </div>
                    <pre className="mt-2 mb-0 whitespace-pre-wrap font-sans leading-5 text-[#334155]">
                      {dr.isi}
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <aside className="flex flex-col gap-5">
          <form
            onSubmit={handleSaveMeta}
            className="rounded-xl border border-[#dbe4ef] bg-white p-6"
          >
            <h2 className="m-0 text-base font-bold text-[#0f172a]">
              Detail pekerjaan & kontak klien
            </h2>

            <dl className="mt-4 flex flex-col gap-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-[#64748b]">Status</dt>
                <dd className="m-0 font-bold text-[#0f172a]">{job.status}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#64748b]">Deadline klien</dt>
                <dd className="m-0 font-bold text-[#0f172a]">
                  {formatDateId(job.deadline_klien)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#64748b]">Deadline disepakati</dt>
                <dd className="m-0 font-bold text-[#0f172a]">
                  {formatDateId(job.deadline_disepakati)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#64748b]">Kisaran harga</dt>
                <dd className="m-0 font-bold text-[#0f172a]">
                  {job.harga_min != null && job.harga_maks != null
                    ? `${formatRp(job.harga_min)} - ${formatRp(job.harga_maks)}`
                    : formatRp(job.harga_min)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#64748b]">Estimasi jam</dt>
                <dd className="m-0 font-bold text-[#0f172a]">
                  {job.jam_estimasi ? `${job.jam_estimasi} jam` : "-"}
                </dd>
              </div>
            </dl>

            <div className="mt-5 border-t border-[#dbe4ef] pt-4 flex flex-col gap-3">
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#0f172a]">
                <span className="inline-flex items-center gap-1.5">
                  <Phone size={13} /> Nomor / kontak klien
                </span>
                <div className="flex gap-2">
                  <input
                    className="h-10 min-w-0 flex-1 rounded-lg border border-[#64748b] px-3 text-sm font-normal outline-none focus:border-[#4f46e5]"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="+62 812-xxxx-xxxx"
                  />
                  {contact && (
                    <Button
                      className="touch-target h-10 shrink-0 rounded-lg px-2.5 text-xs"
                      aria-label="Salin kontak klien"
                      variant="outline"
                      onClick={() => copyValue("contact", contact)}
                    >
                      {copied === "contact" ? "OK" : <Copy size={14} />}
                    </Button>
                  )}
                </div>
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#0f172a]">
                Harga final disepakati (Rp)
                <input
                  type="number"
                  min="0"
                  step="1000"
                  className="h-10 rounded-lg border border-[#64748b] px-3 text-sm font-normal outline-none focus:border-[#4f46e5]"
                  value={finalPrice}
                  onChange={(e) => setFinalPrice(e.target.value)}
                  placeholder="Contoh: 1050000"
                />
              </label>

              <Button
                className="touch-target mt-1 h-10 gap-1.5 rounded-lg text-xs"
                disabled={saving}
                type="submit"
                variant="primary"
              >
                <Save size={14} />
                {saving ? "Menyimpan..." : "Simpan detail"}
              </Button>
              {savedMsg && (
                <p className="m-0 text-xs font-semibold text-[#15803d]">
                  {savedMsg}
                </p>
              )}
            </div>
          </form>
        </aside>
      </div>
    </main>
  );
}
