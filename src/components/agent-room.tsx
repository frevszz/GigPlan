"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Menu,
  SquarePen,
  Send,
  Pencil,
  Terminal,
  X,
} from "lucide-react";
import type {
  AgentRun,
  AgentStep,
  ChatMessage,
  ChatThread,
  ClientDraft,
  Job,
  PendingAction,
} from "@/types";
import CloudBackground from "@/components/cloud-background";
import Navbar, { type NavbarThreadItem } from "@/components/navbar";
import Button from "@/components/ui/button";

interface RunBundle {
  run: AgentRun;
  steps: AgentStep[];
  pending_actions: PendingAction[];
}

const SUGGESTIONS = [
  {
    label: "Buat landing page",
    prompt:
      "Bikin landing page buat brand Kopi Lokal. Ada halaman menu, galeri foto, dan form kontak. Minggu depan butuh buat launching.",
  },
  {
    label: "Buat poster seminar",
    prompt: "Buat poster seminar kampus ukuran A3 dan Instagram Story, deadline 3 hari lagi.",
  },
  {
    label: "Revisi brief",
    prompt: "Proses ulang brief dengan opsi biaya kilat atau geser deadline ke minggu depan.",
  },
];

function formatRp(value: unknown): string {
  if (typeof value !== "number") return "-";
  return `Rp${Math.round(value).toLocaleString("id-ID")}`;
}

function formatSlot(mulai: string, selesai: string): string {
  const s = new Date(mulai);
  const e = new Date(selesai);
  const day = new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Asia/Jakarta",
  }).format(s);
  const hm = (d: Date) =>
    new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: "Asia/Jakarta",
    }).format(d);
  return `${day} · ${hm(s)}-${hm(e)} WIB`;
}

function actionHeading(tipe: PendingAction["tipe_aksi"]): string {
  switch (tipe) {
    case "create_job":
      return "Usulan Job Baru (+ Jadwal & Draf)";
    case "update_job":
      return "Usulan Pembaruan Harga & Deadline";
    case "schedule_blocks":
      return "Usulan Blok Jadwal Kalender";
    case "client_reply":
      return "Usulan Draf Balasan Klien";
  }
}

export default function AgentRoom() {
  const searchParams = useSearchParams();
  const queryJobId = searchParams.get("jobId");

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [threads, setThreads] = useState<NavbarThreadItem[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [drafts, setDrafts] = useState<ClientDraft[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [runsById, setRunsById] = useState<Record<string, RunBundle>>({});
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileName, setProfileName] = useState("");
  const [engineBadge, setEngineBadge] = useState<string | null>(null);

  const [expandedLogs, setExpandedLogs] = useState<Record<string, boolean>>({});
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const lastMessageRef = useRef<HTMLDivElement>(null);
  const lastMessageId = messages[messages.length - 1]?.id;

  // Show the newest reply from its first line; its approval cards follow below it.
  useEffect(() => {
    if (lastMessageId) lastMessageRef.current?.scrollIntoView({ block: "start" });
  }, [lastMessageId]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      if (window.matchMedia("(max-width: 760px)").matches) setSidebarOpen(false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/profile")
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || typeof json?.data?.nama !== "string") {
          throw new Error(json?.error?.message ?? "Gagal memuat profil pengguna.");
        }
        return json.data.nama.trim();
      })
      .then((name) => {
        if (!active) return;
        if (name) {
          setProfileName(name);
        } else {
          setProfileError("Nama profil belum diatur. Atur nama melalui Pengaturan.");
        }
      })
      .catch(() => {
        if (active) setProfileError("Gagal memuat profil pengguna.");
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [sidebarOpen]);

  const loadThreads = useCallback(async () => {
    const res = await fetch("/api/agent/threads");
    const json = await res.json();
    if (res.ok && Array.isArray(json.data)) {
      setThreads(json.data as NavbarThreadItem[]);
      return json.data as NavbarThreadItem[];
    }
    return [];
  }, []);

  const loadThreadDetail = useCallback(async (threadId: string) => {
    const res = await fetch(`/api/agent/threads/${threadId}`);
    const json = await res.json();
    if (!res.ok || !json.data) {
      setError(json.error?.message ?? "Gagal memuat riwayat obrolan.");
      return;
    }
    setSelectedThreadId(threadId);
    setSelectedJob((json.data.job as Job | null) ?? null);
    setDrafts((json.data.drafts as ClientDraft[]) ?? []);
    setMessages((json.data.messages as ChatMessage[]) ?? []);
    setRunsById((json.data.runs_by_id as Record<string, RunBundle>) ?? {});
    setError(null);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/agent/threads")
      .then((res) => (res.ok ? res.json() : null))
      .then(async (json) => {
        if (!active || !Array.isArray(json?.data)) return;
        const list = json.data as NavbarThreadItem[];
        setThreads(list);
        if (!queryJobId) return;

        const matched = list.find((t) => t.job_id === queryJobId);
        if (matched) {
          const detailRes = await fetch(`/api/agent/threads/${matched.id}`);
          const detailJson = await detailRes.json();
          if (!active || !detailRes.ok || !detailJson.data) return;
          setSelectedThreadId(matched.id);
          setSelectedJob((detailJson.data.job as Job | null) ?? null);
          setDrafts((detailJson.data.drafts as ClientDraft[]) ?? []);
          setMessages((detailJson.data.messages as ChatMessage[]) ?? []);
          setRunsById(
            (detailJson.data.runs_by_id as Record<string, RunBundle>) ?? {},
          );
        } else {
          const jobRes = await fetch(`/api/jobs/${queryJobId}`);
          const jobJson = jobRes.ok ? await jobRes.json() : null;
          if (active && jobJson?.data?.job) {
            setSelectedJob(jobJson.data.job as Job);
          }
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [queryJobId]);

  function startNewChat() {
    setSelectedThreadId(null);
    setSelectedJob(null);
    setDrafts([]);
    setMessages([]);
    setRunsById({});
    setMessage("");
    setError(null);
  }

  async function handleDeleteThread(threadId: string, title: string) {
    if (
      !window.confirm(
        `Hapus riwayat chat "${title}"? Job di Papan Job tidak ikut terhapus.`,
      )
    ) {
      return;
    }
    const res = await fetch(`/api/agent/threads/${threadId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      if (selectedThreadId === threadId) startNewChat();
      await loadThreads();
    }
  }

  async function runPrompt(inputText: string, feedback?: string) {
    const trimmed = inputText.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/agent/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: trimmed,
          job_id: selectedJob?.id ?? null,
          thread_id: selectedThreadId,
          ...(feedback ? { feedback } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.data) {
        setError(json.error?.message ?? "Gagal memproses pesan dengan agen.");
        return;
      }

      const thread = json.data.thread as ChatThread;
      setEngineBadge(
        json.data.engine === "gemini"
          ? "Gemini Function Calling"
          : "Mode Agen Deterministik (10 Tools)",
      );
      setMessage("");
      await loadThreads();
      await loadThreadDetail(thread.id);
    } catch {
      setError("Gagal menghubungi server agen.");
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    runPrompt(message);
  }

  async function handleApprove(
    action: PendingAction,
    keputusan: "setuju" | "ubah" | "tolak",
    extra?: { payload_ubah?: Record<string, unknown>; alasan?: string },
  ) {
    setBusyActionId(action.id);
    setError(null);
    try {
      const res = await fetch(`/api/approvals/${action.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keputusan,
          ...extra,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Gagal memproses keputusan.");
        return;
      }

      setRejectingId(null);
      setRejectReason("");
      setEditingId(null);
      setEditValue("");

      if (selectedThreadId) {
        await loadThreadDetail(selectedThreadId);
      }
      await loadThreads();

      // Trigger automatic agent revision when the user rejects with a reason.
      if (keputusan === "tolak" && extra?.alasan) {
        const lastUserText =
          [...messages].reverse().find((m) => m.role === "user")?.content ??
          selectedJob?.brief_text ??
          "Revisi usulan sebelumnya";
        await runPrompt(lastUserText, extra.alasan);
      }
    } finally {
      setBusyActionId(null);
    }
  }

  async function handleCopyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setError("Gagal menyalin teks ke clipboard.");
    }
  }

  async function markDraftSent(draftId: string) {
    const res = await fetch(`/api/drafts/${draftId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "terkirim_simulasi" }),
    });
    if (res.ok && selectedThreadId) {
      await loadThreadDetail(selectedThreadId);
    }
  }

  const activeThreadTitle =
    threads.find((t) => t.id === selectedThreadId)?.judul ??
    selectedJob?.judul ??
    "Chat baru";

  return (
    <div className="relative flex h-dvh overflow-hidden bg-[#f8fafc]">
      <Navbar
        variant="sidebar"
        activePage="agent-room"
        sidebarOpen={sidebarOpen}
        onCloseSidebar={() => setSidebarOpen(false)}
        threads={threads}
        selectedThreadId={selectedThreadId}
        onNewChat={startNewChat}
        onSelectThread={loadThreadDetail}
        onDeleteThread={handleDeleteThread}
      />

      <main className="agent-room-main flex h-full min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#dbe4ef] bg-white px-5 max-[760px]:h-[72px] max-[760px]:pt-2 max-[760px]:px-5 [@media(max-height:500px)]:h-14 [@media(max-height:500px)]:pt-0">
          <div className="flex min-w-0 items-center gap-[10px]">
            <Button
              className="size-11 shrink-0 rounded-lg"
              onClick={() => setSidebarOpen((isOpen) => !isOpen)}
              variant="outline"
              aria-label={sidebarOpen ? "Tutup navigasi" : "Buka navigasi"}
              aria-expanded={sidebarOpen}
            >
              <Menu size={18} aria-hidden="true" />
            </Button>
            <div className="min-w-0">
              <p className="m-0 truncate text-sm font-bold text-[#0f172a] max-[760px]:hidden">
                {activeThreadTitle}
              </p>
              <p className="m-0 hidden truncate text-[17px] font-bold text-[#0f172a] max-[760px]:block">
                Ruang Agen
              </p>
              {engineBadge && (
                <p className="m-0 text-[11px] text-[#64748b]">{engineBadge}</p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={startNewChat}
              className="hidden size-11 place-items-center rounded-full border border-[#dbe4ef] text-[#3730a3] max-[760px]:grid"
              aria-label="Mulai chat baru"
            >
              <SquarePen size={17} aria-hidden="true" />
            </button>
            {selectedJob && (
              <Link
                href={`/jobs/${selectedJob.id}`}
                className="rounded-lg border border-[#dbe4ef] bg-[#f8fafc] px-3 py-2 text-xs font-semibold text-[#0f172a] no-underline hover:bg-[#eef2ff] max-[760px]:hidden"
              >
                Detail Job
              </Link>
            )}
            <Link
              href="/calendar"
              className="rounded-lg border border-[#dbe4ef] bg-[#f8fafc] px-3 py-2 text-xs font-semibold text-[#4f46e5] no-underline hover:bg-[#eef2ff] max-[760px]:hidden"
            >
              Lihat Kalender
            </Link>
          </div>
        </header>

        <section className="relative isolate flex min-h-0 flex-1 flex-col overflow-hidden">
          <CloudBackground />

          {(error || profileError) && (
            <div className="mx-auto mt-4 w-[calc(100%-40px)] max-w-[812px] rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-xs font-medium text-[#b91c1c]">
              {error || profileError}
            </div>
          )}

          {messages.length === 0 ? (
            <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-[620px] px-5 pt-[32px] pb-4 text-center max-[760px]:flex max-[760px]:min-h-full max-[760px]:max-w-none max-[760px]:flex-col max-[760px]:justify-center max-[760px]:pt-4">
              <div className="mx-auto mb-4 grid size-20 place-items-center rounded-[22px] bg-[#4f46e5] text-white max-[760px]:mb-4">
                <Image
                  src="/image/assets/Ikon GigPlan · persegi.svg"
                  alt=""
                  aria-hidden="true"
                  width={80}
                  height={80}
                />
              </div>
              <h1 className="m-0 text-[32px] leading-[1.25] font-bold tracking-[-1.1px] text-[#0f172a] max-[760px]:hidden">
                Ada proyek freelance baru hari ini?
              </h1>
              <h1 className="m-0 hidden text-[29px] leading-[1.25] font-bold tracking-[-0.8px] text-[#0f172a] max-[760px]:block">
                {profileName
                  ? `Selamat datang ${profileName}, apakah ada proyek freelance baru?`
                  : "Selamat datang! Ada proyek freelance baru?"}
              </h1>
              <p className="mt-[13px] mb-0 text-sm leading-[1.6] text-[#475569]">
                <span className="max-[760px]:hidden">
                  Tempel brief dari chat klien di bawah, atau pilih proyek di
                  sidebar kiri. Agen akan mengecek jadwal kuliah, menghitung
                  kisaran harga, dan menyiapkan kartu persetujuan sebelum
                  menulis ke Papan Job dan Kalender.
                </span>
                <span className="hidden text-[11px] leading-[1.4] max-[760px]:inline">
                  Tempel brief klien di bawah, atau pilih job di sidebar kiri
                  untuk mulai bekerja.
                </span>
              </p>
            </div>
            </div>
          ) : (
            <div
              className="min-h-0 w-full flex-1 overflow-y-auto"
              aria-live="polite"
            >
              <div className="mx-auto flex w-full max-w-[860px] flex-col gap-4 px-5 pt-6 pb-6">
              {messages.map((msg) => {
                const runBundle =
                  msg.role === "assistant" && msg.run_id
                    ? runsById[msg.run_id]
                    : undefined;
                const logOpen = msg.run_id
                  ? Boolean(expandedLogs[msg.run_id])
                  : false;

                return (
                  <div
                    key={msg.id}
                    ref={msg.id === lastMessageId ? lastMessageRef : undefined}
                    className="flex min-w-0 scroll-mt-4 flex-col gap-3"
                  >
                    <div
                      className={`max-w-[88%] whitespace-pre-line [overflow-wrap:anywhere] rounded-xl px-4 py-3 text-sm leading-6 ${
                        msg.role === "user"
                          ? "ml-auto bg-[#4f46e5] text-white"
                          : "mr-auto border border-[#dbe4ef] bg-white text-[#0f172a]"
                      }`}
                    >
                      {msg.content}
                    </div>

                    {runBundle && runBundle.pending_actions.length > 0 && (
                      <div className="flex flex-col gap-3">
                        {runBundle.pending_actions.map((action) => {
                          const isWaiting = action.status === "menunggu";
                          // schedule_blocks keeps its blocks in "sesudah"; create_job has an object there.
                          const blocksPreview =
                            (Array.isArray(action.pratinjau?.sesudah)
                              ? (action.pratinjau.sesudah as Array<{
                                  mulai: string;
                                  selesai: string;
                                }>)
                              : undefined) ??
                            (action.pratinjau?.blok_usulan as
                              | Array<{ mulai: string; selesai: string }>
                              | undefined) ??
                            [];
                          const draftPreview =
                            action.tipe_aksi === "client_reply"
                              ? String(action.payload?.isi ?? "")
                              : typeof action.pratinjau?.draf_balasan ===
                                  "string"
                                ? action.pratinjau.draf_balasan
                                : "";

                          return (
                            <article
                              key={action.id}
                              className="min-w-0 rounded-xl border border-[#b7c6ff] bg-white p-4 shadow-xs [overflow-wrap:anywhere]"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="rounded border border-[#c7d2fe] bg-[#eef2ff] px-2 py-0.5 text-[11px] font-bold text-[#3730a3]">
                                    {actionHeading(action.tipe_aksi)}
                                  </span>
                                  <span
                                    className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                                      action.status === "disetujui" ||
                                      action.status === "diubah"
                                        ? "bg-[#dcfce7] text-[#15803d]"
                                        : action.status === "ditolak"
                                          ? "bg-[#fef2f2] text-[#b91c1c]"
                                          : "bg-[#fef9c3] text-[#854d0e]"
                                    }`}
                                  >
                                    {action.status}
                                  </span>
                                </div>
                                <span className="text-[11px] text-[#64748b]">
                                  Kartu Persetujuan (sebelum & sesudah)
                                </span>
                              </div>

                              {(action.tipe_aksi === "create_job" ||
                                action.tipe_aksi === "update_job") && (
                                <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-[#f8fafc] p-3 text-xs max-[600px]:grid-cols-1">
                                  <div>
                                    <p className="m-0 font-bold text-[#64748b]">
                                      Sebelum
                                    </p>
                                    <p className="mt-1 mb-0 text-[#475569]">
                                      {action.pratinjau?.sebelum
                                        ? `${(action.pratinjau.sebelum as Record<string, unknown>).judul} · ${formatRp((action.pratinjau.sebelum as Record<string, unknown>).harga_min)} - ${formatRp((action.pratinjau.sebelum as Record<string, unknown>).harga_maks)}`
                                        : "Belum tersimpan di Papan Job"}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="m-0 font-bold text-[#3730a3]">
                                      Sesudah
                                    </p>
                                    <p className="mt-1 mb-0 font-semibold text-[#0f172a]">
                                      {String(action.payload?.judul ?? "-")} (
                                      {String(action.payload?.klien ?? "-")})
                                    </p>
                                    <p className="mt-1 mb-0 text-[#475569]">
                                      Kisaran:{" "}
                                      {formatRp(action.payload?.harga_min)} -{" "}
                                      {formatRp(action.payload?.harga_maks)}
                                      {action.payload?.harga_final
                                        ? ` · Final: ${formatRp(action.payload.harga_final)}`
                                        : ""}
                                    </p>
                                    <p className="mt-0.5 mb-0 text-[#475569]">
                                      Deadline klien:{" "}
                                      {typeof action.payload?.deadline_klien === "string"
                                        ? action.payload.deadline_klien.slice(0, 10)
                                        : "belum pasti"}
                                    </p>
                                    {typeof action.pratinjau?.perkiraan_selesai ===
                                      "string" && (
                                      <p className="mt-0.5 mb-0 text-[#475569]">
                                        Perkiraan selesai (belum disepakati klien):{" "}
                                        {action.pratinjau.perkiraan_selesai.slice(0, 10)}
                                      </p>
                                    )}
                                    {typeof action.payload
                                      ?.deadline_disepakati === "string" && (
                                      <p className="mt-0.5 mb-0 text-[#475569]">
                                        Usulan deadline:{" "}
                                        {action.payload.deadline_disepakati.slice(
                                          0,
                                          10,
                                        )}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              )}

                              {(action.tipe_aksi === "schedule_blocks" ||
                                (action.tipe_aksi === "create_job" &&
                                  Array.isArray(blocksPreview) &&
                                  blocksPreview.length > 0)) && (
                                <div className="mt-3 rounded-lg bg-[#f8fafc] p-3 text-xs">
                                  <p className="m-0 font-bold text-[#0f172a]">
                                    Blok kerja yang akan ditambahkan ke Kalender
                                    (
                                    {Array.isArray(blocksPreview)
                                      ? blocksPreview.length
                                      : 0}{" "}
                                    blok):
                                  </p>
                                  <ul className="mt-2 mb-0 flex flex-wrap gap-2 pl-0 list-none">
                                    {(Array.isArray(blocksPreview)
                                      ? blocksPreview
                                      : []
                                    ).map((b, idx) => (
                                      <li
                                        key={`${action.id}-blk-${idx}`}
                                        className="rounded border border-dashed border-[#4f46e5] bg-[#eef2ff] px-2.5 py-1 font-medium text-[#3730a3]"
                                      >
                                        {formatSlot(b.mulai, b.selesai)}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {draftPreview && (
                                <div className="mt-3 rounded-lg border border-[#dbe4ef] bg-[#f8fafc] p-3 text-xs">
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="m-0 font-bold text-[#0f172a]">
                                      Draf balasan klien (tidak dikirim
                                      otomatis)
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleCopyText(action.id, draftPreview)
                                      }
                                      className="touch-target inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border border-[#cbd5e1] bg-white px-2 py-1 text-[11px] font-semibold text-[#0f172a] hover:bg-[#eef2ff]"
                                    >
                                      <Copy size={12} aria-hidden="true" />
                                      {copiedId === action.id
                                        ? "Tersalin"
                                        : "Salin ke WA"}
                                    </button>
                                  </div>
                                  <pre className="mt-2 mb-0 whitespace-pre-wrap font-sans leading-5 text-[#334155]">
                                    {draftPreview}
                                  </pre>
                                </div>
                              )}

                              {action.alasan && (
                                <p className="mt-2 mb-0 text-xs text-[#64748b]">
                                  Catatan: {action.alasan}
                                </p>
                              )}

                              {isWaiting && (
                                <div className="mt-3 flex flex-col gap-2">
                                  <div className="flex flex-wrap gap-2">
                                    <Button
                                      className="touch-target h-9 gap-1.5 rounded-lg px-3.5 text-xs"
                                      disabled={busyActionId === action.id}
                                      onClick={() =>
                                        handleApprove(action, "setuju")
                                      }
                                      variant="primary"
                                    >
                                      <Check size={14} aria-hidden="true" />
                                      Setuju & Jalankan
                                    </Button>

                                    {(action.tipe_aksi === "client_reply" ||
                                      action.tipe_aksi === "create_job" ||
                                      action.tipe_aksi === "update_job") && (
                                      <Button
                                        className="touch-target h-9 gap-1.5 rounded-lg px-3 text-xs"
                                        disabled={busyActionId === action.id}
                                        onClick={() => {
                                          setEditingId(action.id);
                                          setRejectingId(null);
                                          setEditValue(
                                            action.tipe_aksi === "client_reply"
                                              ? String(
                                                  action.payload?.isi ?? "",
                                                )
                                              : String(
                                                  action.payload?.harga_final ??
                                                    action.payload
                                                      ?.harga_maks ??
                                                    "",
                                                ),
                                          );
                                        }}
                                        variant="outline"
                                      >
                                        <Pencil size={13} aria-hidden="true" />
                                        Ubah
                                      </Button>
                                    )}

                                    <Button
                                      className="touch-target h-9 gap-1.5 rounded-lg border border-[#fecaca] px-3 text-xs text-[#b91c1c] hover:bg-[#fef2f2]"
                                      disabled={busyActionId === action.id}
                                      onClick={() => {
                                        setRejectingId(action.id);
                                        setEditingId(null);
                                      }}
                                      variant="ghost"
                                    >
                                      <X size={14} aria-hidden="true" />
                                      Tolak & Revisi
                                    </Button>
                                  </div>

                                  {editingId === action.id && (
                                    <div className="mt-1 flex flex-col gap-2 rounded-lg border border-[#dbe4ef] bg-[#f8fafc] p-3">
                                      <label className="text-xs font-semibold text-[#0f172a]">
                                        {action.tipe_aksi === "client_reply"
                                          ? "Edit isi draf balasan"
                                          : "Ubah harga final (Rp)"}
                                      </label>
                                      {action.tipe_aksi === "client_reply" ? (
                                        <textarea
                                          rows={4}
                                          className="rounded-lg border border-[#64748b] bg-white p-2.5 text-xs outline-none focus:border-[#4f46e5]"
                                          value={editValue}
                                          onChange={(e) =>
                                            setEditValue(e.target.value)
                                          }
                                        />
                                      ) : (
                                        <input
                                          type="number"
                                          className="h-10 rounded-lg border border-[#64748b] bg-white px-3 text-xs outline-none focus:border-[#4f46e5]"
                                          value={editValue}
                                          onChange={(e) =>
                                            setEditValue(e.target.value)
                                          }
                                        />
                                      )}
                                      <div className="flex flex-wrap gap-2">
                                        <Button
                                          className="touch-target h-8 rounded-lg px-3 text-xs"
                                          variant="primary"
                                          disabled={busyActionId === action.id}
                                          onClick={() => {
                                            const patch =
                                              action.tipe_aksi ===
                                              "client_reply"
                                                ? { isi: editValue }
                                                : {
                                                    harga_final:
                                                      Number(editValue) ||
                                                      undefined,
                                                  };
                                            handleApprove(action, "ubah", {
                                              payload_ubah: patch,
                                            });
                                          }}
                                        >
                                          Simpan perubahan & Setuju
                                        </Button>
                                        <Button
                                          className="touch-target h-8 rounded-lg px-3 text-xs"
                                          variant="outline"
                                          onClick={() => setEditingId(null)}
                                        >
                                          Batal
                                        </Button>
                                      </div>
                                    </div>
                                  )}

                                  {rejectingId === action.id && (
                                    <div className="mt-1 flex flex-col gap-2 rounded-lg border border-[#fecaca] bg-[#fef2f2] p-3">
                                      <label className="text-xs font-semibold text-[#991b1b]">
                                        Alasan penolakan (agen akan otomatis
                                        merevisi usulan):
                                      </label>
                                      <input
                                        type="text"
                                        className="h-10 rounded-lg border border-[#fca5a5] bg-white px-3 text-xs outline-none focus:border-[#b91c1c]"
                                        placeholder="Misal: Geser ke minggu depan atau gunakan biaya kilat"
                                        value={rejectReason}
                                        onChange={(e) =>
                                          setRejectReason(e.target.value)
                                        }
                                      />
                                      <div className="flex flex-wrap gap-2">
                                        <Button
                                          className="touch-target h-8 rounded-lg bg-[#b91c1c]! px-3 text-xs text-white! hover:bg-[#991b1b]!"
                                          disabled={
                                            busyActionId === action.id ||
                                            rejectReason.trim().length < 3
                                          }
                                          onClick={() =>
                                            handleApprove(action, "tolak", {
                                              alasan: rejectReason.trim(),
                                            })
                                          }
                                        >
                                          Kirim penolakan & Minta revisi
                                        </Button>
                                        <Button
                                          className="touch-target h-8 rounded-lg px-3 text-xs"
                                          variant="outline"
                                          onClick={() => setRejectingId(null)}
                                        >
                                          Batal
                                        </Button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    )}

                    {runBundle && runBundle.steps.length > 0 && msg.run_id && (
                      <div className="rounded-xl border border-[#dbe4ef] bg-white px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedLogs((prev) => ({
                              ...prev,
                              [msg.run_id!]: !prev[msg.run_id!],
                            }))
                          }
                          aria-expanded={logOpen}
                          className="touch-target flex w-full cursor-pointer items-center justify-between gap-2 text-left text-xs font-semibold text-[#475569]"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Terminal size={14} aria-hidden="true" />
                            Log aktivitas agen ({runBundle.steps.length}{" "}
                            panggilan alat · status: {runBundle.run.status})
                          </span>
                          {logOpen ? (
                            <ChevronUp size={15} aria-hidden="true" />
                          ) : (
                            <ChevronDown size={15} aria-hidden="true" />
                          )}
                        </button>

                        {logOpen && (
                          <ol className="mt-3 mb-1 flex flex-col gap-2 pl-0 list-none">
                            {runBundle.steps.map((step) => (
                              <li
                                key={step.id}
                                className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono font-bold text-[#0f172a]">
                                    #{step.nomor} {step.nama_alat}
                                  </span>
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                      step.status === "berhasil"
                                        ? "bg-[#dcfce7] text-[#15803d]"
                                        : "bg-[#fef2f2] text-[#b91c1c]"
                                    }`}
                                  >
                                    {step.status}
                                  </span>
                                </div>
                                <p className="mt-1 mb-0 break-all font-mono text-[11px] text-[#64748b]">
                                  arg:{" "}
                                  {JSON.stringify(step.argumen).slice(0, 180)}
                                </p>
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {drafts.length > 0 && (
                <section className="rounded-xl border border-[#dbe4ef] bg-white p-4">
                  <h2 className="m-0 text-xs font-bold text-[#475569]">
                    Draf balasan klien tersimpan ({drafts.length})
                  </h2>
                  <div className="mt-3 flex flex-col gap-3">
                    {drafts.map((dr) => (
                      <div
                        key={dr.id}
                        className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded bg-[#eef2ff] px-2 py-0.5 font-bold text-[#3730a3]">
                            {dr.status === "terkirim_simulasi"
                              ? "Terkirim (simulasi)"
                              : dr.status}
                          </span>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopyText(dr.id, dr.isi)}
                              className="touch-target inline-flex cursor-pointer items-center gap-1 rounded border border-[#cbd5e1] bg-white px-2.5 py-1 font-semibold text-[#0f172a]"
                            >
                              <Copy size={12} aria-hidden="true" />
                              {copiedId === dr.id ? "Tersalin" : "Salin ke WA"}
                            </button>
                            {dr.status !== "terkirim_simulasi" && (
                              <button
                                type="button"
                                onClick={() => markDraftSent(dr.id)}
                                className="touch-target inline-flex cursor-pointer items-center gap-1 rounded bg-[#4f46e5] px-2.5 py-1 font-semibold text-white"
                              >
                                <Send size={12} aria-hidden="true" />
                                Tandai terkirim (simulasi)
                              </button>
                            )}
                          </div>
                        </div>
                        <pre className="mt-2 mb-0 whitespace-pre-wrap font-sans leading-5 text-[#334155]">
                          {dr.isi}
                        </pre>
                      </div>
                    ))}
                  </div>
                </section>
              )}
              </div>
            </div>
          )}

          <div className="agent-room-composer w-full shrink-0 px-5 pt-4 pb-[22px] max-[760px]:flex max-[760px]:flex-col-reverse max-[760px]:gap-1.5 max-[760px]:pt-3 max-[760px]:pb-3 [@media(max-height:500px)]:pt-2 [@media(max-height:500px)]:pb-2">
            <p className="m-0 hidden max-[760px]:block [@media(max-height:500px)]:hidden max-[760px]:text-center max-[760px]:text-[10px] max-[760px]:leading-[1.4] max-[760px]:text-[#64748b]">
              Agen hanya mengusulkan. Job, blok kalender, dan draf balasan baru
              disimpan setelah kamu menekan Setuju.
            </p>
            <form
              className="mx-auto w-full max-w-[860px] rounded-xl border border-[#dbe4ef] bg-white px-3 pt-[13px] pb-[10px] shadow-[0_6px_25px_rgba(15,23,42,0.12)] max-[760px]:rounded-[15px] max-[760px]:px-3 max-[760px]:py-2"
              onSubmit={handleSubmit}
              id="composer"
            >
              <label
                className="mb-[7px] block text-xs font-semibold text-[#475569] max-[760px]:sr-only [@media(max-height:500px)]:sr-only"
                htmlFor="agent-message"
              >
                Tulis pesan atau tempel brief klien
              </label>
              <div className="flex items-end gap-[10px]">
                <textarea
                  className="field-sizing-content max-h-[min(200px,30dvh)] min-h-[68px] min-w-0 flex-1 resize-y [@media(max-height:500px)]:min-h-[46px] rounded-lg border border-[#64748b] bg-white px-3 py-[11px] text-sm text-[#0f172a] outline-none placeholder:text-[#737373] focus:border-[#4f46e5] focus:ring-2 focus:ring-[#c7d2fe] max-[760px]:min-h-[46px] max-[760px]:text-base max-[760px]:resize-none max-[760px]:border-0 max-[760px]:px-1 max-[760px]:py-2"
                  id="agent-message"
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Tempel brief klien, atau tulis pesan..."
                  rows={2}
                  value={message}
                />
                <Button
                  className="h-11 shrink-0 rounded-lg px-[18px] text-sm max-[760px]:rounded-full"
                  disabled={sending || !message.trim()}
                  type="submit"
                  variant="primary"
                >
                  {sending ? "Memproses..." : "Kirim"}
                  <Send className="hidden max-[760px]:ml-1 max-[760px]:block" size={13} aria-hidden="true" />
                </Button>
              </div>
              <p className="mt-[7px] mb-0 text-xs leading-5 text-[#475569] max-[760px]:hidden [@media(max-height:500px)]:hidden">
                Agen hanya mengusulkan. Job, blok kalender, dan draf balasan
                baru disimpan setelah kamu menekan Setuju.
              </p>
            </form>

            {messages.length === 0 && (
              <div className="mx-auto mt-[11px] flex max-w-[860px] flex-wrap gap-2 max-[760px]:hidden [@media(max-height:500px)]:hidden">
                {SUGGESTIONS.map(({ label, prompt }) => (
                  <Button
                    className="touch-target max-w-[155px] rounded-lg px-[12px] py-[10px] text-left text-xs"
                    key={label}
                    onClick={() => runPrompt(prompt)}
                    variant="card"
                    title={prompt}
                  >
                    <span className="truncate">{prompt}</span>
                  </Button>
                ))}
              </div>
            )}
            {messages.length === 0 && (
              <div className="hidden max-w-[860px] gap-1.5 max-[760px]:flex max-[760px]:flex-nowrap max-[760px]:overflow-x-auto">
                {threads.length === 0 ? (
                  SUGGESTIONS.map(({ label, prompt }) => (
                    <Button
                      className="touch-target h-8 shrink-0 rounded-full px-3 text-xs"
                      key={label}
                      onClick={() => runPrompt(prompt)}
                      title={prompt}
                      variant="card"
                    >
                      {label}
                    </Button>
                  ))
                ) : (
                  <>
                    <Button
                      className="touch-target h-8 shrink-0 rounded-xl px-3 text-xs"
                      onClick={() =>
                        runPrompt("Bantu saya membuat job baru dari brief yang akan saya berikan.")
                      }
                      variant="card"
                    >
                      Buat job baru
                    </Button>
                    {threads.slice(0, 2).map((thread) => {
                      const title = thread.job_klien || thread.judul;
                      return (
                        <Button
                          className="touch-target h-8 max-w-[200px] shrink-0 rounded-xl px-3 text-xs"
                          key={thread.id}
                          onClick={() => loadThreadDetail(thread.id)}
                          title={`Lanjutkan ${title}`}
                          variant="card"
                        >
                          <span className="truncate">Lanjutkan {title}</span>
                        </Button>
                      );
                    })}
                  </>
                )}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
