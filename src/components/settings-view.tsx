"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { SignOutButton } from "@clerk/nextjs";
import { Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import type {
  BlockedDate,
  ClassSchedule,
  IntegrationStatus,
  Profile,
} from "@/types";
import Button from "@/components/ui/button";

const DAY_OPTIONS = [
  { value: 1, label: "Senin" },
  { value: 2, label: "Selasa" },
  { value: 3, label: "Rabu" },
  { value: 4, label: "Kamis" },
  { value: 5, label: "Jumat" },
  { value: 6, label: "Sabtu" },
  { value: 0, label: "Minggu" },
];

function dayName(hari: number): string {
  return DAY_OPTIONS.find((d) => d.value === hari)?.label ?? `Hari ${hari}`;
}

export default function SettingsView() {
  const [mobileSection, setMobileSection] = useState<"profile" | "classes" | "blocked">("profile");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [schedules, setSchedules] = useState<ClassSchedule[]>([]);
  const [blockedDates, setBlockedDates] = useState<BlockedDate[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [clsName, setClsName] = useState("");
  const [clsDay, setClsDay] = useState("1");
  const [clsStart, setClsStart] = useState("08:00");
  const [clsEnd, setClsEnd] = useState("10:00");

  const [blkTitle, setBlkTitle] = useState("");
  const [blkType, setBlkType] = useState<"uts" | "uas" | "libur" | "lainnya">("uas");
  const [blkStart, setBlkStart] = useState("");
  const [blkEnd, setBlkEnd] = useState("");
  const [blkFactor, setBlkFactor] = useState("0");

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [pRes, sRes, bRes] = await Promise.all([
        fetch("/api/profile"),
        fetch("/api/schedules"),
        fetch("/api/blocked-dates"),
      ]);
      const [pJson, sJson, bJson] = await Promise.all([
        pRes.json(),
        sRes.json(),
        bRes.json(),
      ]);
      if (pJson.data) setProfile(pJson.data as Profile);
      if (pJson.meta?.integrations) {
        setIntegrations(pJson.meta.integrations as IntegrationStatus);
      }
      if (Array.isArray(sJson.data)) setSchedules(sJson.data as ClassSchedule[]);
      if (Array.isArray(bJson.data)) setBlockedDates(bJson.data as BlockedDate[]);
      setError(null);
    } catch {
      setError("Gagal memuat data pengaturan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const syncSection = () => {
      const hash = window.location.hash;
      setMobileSection(hash === "#classes" ? "classes" : hash === "#blocked" ? "blocked" : "profile");
    };
    syncSection();
    window.addEventListener("hashchange", syncSection);
    return () => window.removeEventListener("hashchange", syncSection);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/profile").then((r) => r.json()),
      fetch("/api/schedules").then((r) => r.json()),
      fetch("/api/blocked-dates").then((r) => r.json()),
    ])
      .then(([profJson, schJson, blkJson]) => {
        if (!active) return;
        if (profJson.data) setProfile(profJson.data as Profile);
        if (profJson.meta?.integrations) {
          setIntegrations(profJson.meta.integrations as IntegrationStatus);
        }
        if (Array.isArray(schJson.data)) setSchedules(schJson.data);
        if (Array.isArray(blkJson.data)) setBlockedDates(blkJson.data);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("Gagal memuat pengaturan dari server.");
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (!profile) return;
    setSavingProfile(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama: profile.nama,
          tarif_per_jam: Number(profile.tarif_per_jam),
          jam_kerja_mulai: profile.jam_kerja_mulai,
          jam_kerja_selesai: profile.jam_kerja_selesai,
          max_jam_per_hari: Number(profile.max_jam_per_hari),
          jeda_menit: Number(profile.jeda_menit),
          persen_kilat: Number(profile.persen_kilat),
          zona_waktu: profile.zona_waktu,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error?.message ?? "Gagal menyimpan pengaturan.");
        return;
      }
      setProfile(json.data as Profile);
      setNotice("Pengaturan tarif dan kapasitas berhasil disimpan.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function addClass(event: FormEvent) {
    event.preventDefault();
    if (!clsName.trim()) return;
    const res = await fetch("/api/schedules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mata_kuliah: clsName.trim(),
        hari: Number(clsDay),
        jam_mulai: clsStart,
        jam_selesai: clsEnd,
        tanggal_mulai_semester: "2026-09-01",
        tanggal_selesai_semester: "2027-06-30",
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error?.message ?? "Gagal menambah jadwal kuliah.");
      return;
    }
    setClsName("");
    setError(null);
    await loadAll();
  }

  async function deleteClass(id: string) {
    const res = await fetch(`/api/schedules/${id}`, { method: "DELETE" });
    if (res.ok) await loadAll();
  }

  async function addBlocked(event: FormEvent) {
    event.preventDefault();
    if (!blkTitle.trim() || !blkStart || !blkEnd) return;
    const res = await fetch("/api/blocked-dates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        judul: blkTitle.trim(),
        tipe: blkType,
        tanggal_mulai: blkStart,
        tanggal_selesai: blkEnd,
        faktor_kapasitas: Number(blkFactor),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error?.message ?? "Gagal menambah blok ujian/libur.");
      return;
    }
    setBlkTitle("");
    setBlkStart("");
    setBlkEnd("");
    setError(null);
    await loadAll();
  }

  async function deleteBlocked(id: string) {
    const res = await fetch(`/api/blocked-dates/${id}`, { method: "DELETE" });
    if (res.ok) await loadAll();
  }

  async function handleResetDemo() {
    if (!window.confirm("Reset seluruh data demo ke kondisi awal?")) return;
    const res = await fetch("/api/demo/reset", { method: "POST" });
    if (res.ok) {
      setNotice("Data demo berhasil dikembalikan ke kondisi awal.");
      await loadAll();
    }
  }

  if (loading || !profile) {
    return (
      <main className="mobile-app-main mx-auto w-[calc(100%-40px)] max-w-[1000px] py-8 pb-28 max-[760px]:pt-0">
        <p className="text-sm text-[#64748b]">Memuat pengaturan...</p>
      </main>
    );
  }

  return (
    <main className="mobile-app-main mx-auto w-[calc(100%-48px)] max-w-[1000px] pt-8 pb-12 max-[760px]:w-[calc(100%-40px)] max-[760px]:pt-0 max-[760px]:pb-28">
      <div className="flex flex-wrap items-end justify-between gap-4 max-[760px]:hidden">
        <div>
          <h1 className="m-0 text-[30px] leading-tight font-bold tracking-[-1px]">
            Pengaturan & Jadwal Kuliah
          </h1>
          <p className="mt-[7px] mb-0 text-sm text-[#475569]">
            Parameter ini dipakai langsung oleh agen AI saat menghitung harga
            dan mencari slot kosong.
          </p>
        </div>
        <Button
          className="touch-target h-10 gap-2 rounded-lg border-[#fecaca] px-3.5 text-xs text-[#b91c1c] hover:bg-[#fef2f2]"
          variant="outline"
          onClick={handleResetDemo}
        >
          <RotateCcw size={14} />
          Reset Data Demo
        </Button>
      </div>

      {notice && (
        <div className="mt-4 rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 text-sm text-[#15803d]">
          {notice}
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm text-[#b91c1c]">
          {error}
        </div>
      )}

      <div className="mb-4 hidden max-[760px]:block">
        <Link
          href={mobileSection === "profile" ? "/" : mobileSection === "classes" ? "/calendar" : "/settings#classes"}
          className="touch-target text-[13px] font-semibold text-[#3730a3] no-underline"
        >
          ‹ {mobileSection === "profile" ? "Kembali" : mobileSection === "classes" ? "Kembali ke Kalender" : "Jadwal kuliah"}
        </Link>
        <h1 className="mt-3 mb-1 text-[32px] leading-tight font-bold tracking-[-0.8px]">
          {mobileSection === "profile" ? "Profil" : mobileSection === "classes" ? "Jadwal kuliah" : "Blok ujian dan libur"}
        </h1>
        <p className="m-0 text-[14px] leading-5 text-[#475569]">
          {mobileSection === "classes"
            ? "Jadwal kuliah berulang tiap minggu dipakai agen untuk mencari slot kosong. Blok ujian atau libur memengaruhi kapasitas."
            : mobileSection === "blocked"
              ? "Tandai ujian atau libur agar agen tidak menjadwalkan pekerjaan di luar kapasitasmu."
              : "Kelola profil, tarif, kapasitas, dan jadwal yang dipakai oleh agen."}
        </p>
        {mobileSection === "profile" && (
          <>
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[#e5f1ff] px-4 py-4">
              <span className="grid size-[54px] shrink-0 place-items-center rounded-full bg-[#4f8e90] text-lg font-bold text-white" aria-hidden="true">
                {profile.nama.split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase()}
              </span>
              <div>
                <p className="m-0 text-[20px] font-bold">{profile.nama}</p>
                <p className="mt-0.5 mb-0 text-[13px] text-[#475569]">Freelancer · {integrations?.supabase === "configured" ? "Akun terhubung" : "Data dummy"}</p>
              </div>
            </div>
            <section className="mt-3 rounded-2xl border border-[#dbe4ef] bg-white px-4 py-3">
              <h2 className="m-0 text-[16px] font-bold">Pengaturan akun</h2>
              <dl className="mb-0 mt-2 text-[13px]">
                <div className="flex justify-between border-t border-[#dbe4ef] py-3">
                  <dt className="text-[#475569]">Tarif per jam</dt>
                  <dd className="m-0 font-bold">Rp{Number(profile.tarif_per_jam).toLocaleString("id-ID")}</dd>
                </div>
                <div className="flex justify-between border-t border-[#dbe4ef] py-3">
                  <dt className="text-[#475569]">Kapasitas per hari</dt>
                  <dd className="m-0 font-bold">{profile.max_jam_per_hari} jam</dd>
                </div>
                <div className="flex justify-between border-t border-[#dbe4ef] pt-3">
                  <dt className="text-[#475569]">Zona waktu</dt>
                  <dd className="m-0 font-bold">{profile.zona_waktu.replace("Asia/", "")} ({profile.zona_waktu === "Asia/Jakarta" ? "WIB" : profile.zona_waktu === "Asia/Makassar" ? "WITA" : "WIT"})</dd>
                </div>
              </dl>
            </section>
            <section className="mt-3 rounded-2xl border border-[#dbe4ef] bg-white p-4">
              <h2 className="m-0 text-[16px] font-bold">Akun dummy</h2>
              <Link href="#profile" className="mt-3 flex h-11 items-center justify-center rounded-xl border border-[#dbe4ef] text-sm font-semibold text-[#3730a3] no-underline">
                Edit data dummy
              </Link>
              {integrations?.clerk === "configured" && (
                <SignOutButton redirectUrl="/sign-in">
                  <button
                    type="button"
                    className="mt-3 flex h-11 w-full items-center justify-center rounded-xl bg-[#fef2f2] text-sm font-semibold text-[#b91c1c]"
                  >
                    Keluar
                  </button>
                </SignOutButton>
              )}
            </section>
            <nav aria-label="Pengaturan profil" className="mt-3 grid grid-cols-2 gap-2">
              <Link href="/settings#classes" className="rounded-xl border border-[#dbe4ef] bg-white px-3 py-3 text-center text-xs font-semibold text-[#3730a3] no-underline">
                Jadwal kuliah
              </Link>
              <Link href="/settings#blocked" className="rounded-xl border border-[#dbe4ef] bg-white px-3 py-3 text-center text-xs font-semibold text-[#3730a3] no-underline">
                Blok ujian dan libur
              </Link>
            </nav>
          </>
        )}
      </div>

      {integrations && (
        <section className={`mt-5 rounded-xl border border-[#dbe4ef] bg-white p-5 max-[760px]:hidden`}>
          <h2 className="m-0 text-sm font-bold text-[#0f172a]">
            Status integrasi backend
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
              <p className="m-0 font-bold text-[#0f172a]">Supabase Postgres</p>
              <p className="mt-1 mb-0 text-[#475569]">
                {integrations.supabase === "configured"
                  ? "Terhubung (RLS aktif)"
                  : "Mode lokal (isi NEXT_PUBLIC_SUPABASE_URL & ANON_KEY)"}
              </p>
            </div>
            <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
              <p className="m-0 font-bold text-[#0f172a]">Clerk Auth</p>
              <p className="mt-1 mb-0 text-[#475569]">
                {integrations.clerk === "configured"
                  ? "Terhubung"
                  : "Mode demo terbuka (isi CLERK keys di .env.local)"}
              </p>
            </div>
            <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
              <p className="m-0 font-bold text-[#0f172a]">Gemini AI</p>
              <p className="mt-1 mb-0 text-[#475569]">
                {integrations.gemini === "configured"
                  ? "Aktif"
                  : "Fallback lokal (isi GEMINI_API_KEY)"}
              </p>
            </div>
          </div>
        </section>
      )}

      <form
        onSubmit={saveProfile}
        id="profile"
        className={`mt-5 rounded-xl border border-[#dbe4ef] bg-white p-6 max-[760px]:p-4 ${mobileSection === "profile" ? "" : "max-[760px]:hidden"}`}
      >
        <h2 className="m-0 text-base font-bold text-[#0f172a]">
          Tarif dan kapasitas kerja
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#0f172a]">
            Nama tampilan
            <input
              className="h-11 rounded-lg border border-[#64748b] px-3 text-sm font-normal"
              value={profile.nama}
              onChange={(e) => setProfile({ ...profile, nama: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#0f172a]">
            Tarif per jam (Rp)
            <input
              type="number"
              min="1000"
              step="1000"
              className="h-11 rounded-lg border border-[#64748b] px-3 text-sm font-normal"
              value={profile.tarif_per_jam}
              onChange={(e) =>
                setProfile({ ...profile, tarif_per_jam: Number(e.target.value) })
              }
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#0f172a]">
            Jam kerja mulai (HH:mm)
            <input
              type="time"
              className="h-11 rounded-lg border border-[#64748b] px-3 text-sm font-normal"
              value={profile.jam_kerja_mulai}
              onChange={(e) =>
                setProfile({ ...profile, jam_kerja_mulai: e.target.value })
              }
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#0f172a]">
            Jam kerja selesai (HH:mm)
            <input
              type="time"
              className="h-11 rounded-lg border border-[#64748b] px-3 text-sm font-normal"
              value={profile.jam_kerja_selesai}
              onChange={(e) =>
                setProfile({ ...profile, jam_kerja_selesai: e.target.value })
              }
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#0f172a]">
            Batas jam freelance per hari
            <input
              type="number"
              min="1"
              max="16"
              step="0.5"
              className="h-11 rounded-lg border border-[#64748b] px-3 text-sm font-normal"
              value={profile.max_jam_per_hari}
              onChange={(e) =>
                setProfile({
                  ...profile,
                  max_jam_per_hari: Number(e.target.value),
                })
              }
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#0f172a]">
            Jeda antar blok (menit)
            <input
              type="number"
              min="0"
              max="240"
              step="5"
              className="h-11 rounded-lg border border-[#64748b] px-3 text-sm font-normal"
              value={profile.jeda_menit}
              onChange={(e) =>
                setProfile({ ...profile, jeda_menit: Number(e.target.value) })
              }
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#0f172a]">
            Persentase biaya kilat (%)
            <input
              type="number"
              min="0"
              max="200"
              className="h-11 rounded-lg border border-[#64748b] px-3 text-sm font-normal"
              value={profile.persen_kilat}
              onChange={(e) =>
                setProfile({ ...profile, persen_kilat: Number(e.target.value) })
              }
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-[#0f172a]">
            Zona waktu
            <select
              className="h-11 rounded-lg border border-[#64748b] bg-white px-3 text-sm font-normal"
              value={profile.zona_waktu}
              onChange={(e) =>
                setProfile({ ...profile, zona_waktu: e.target.value })
              }
            >
              <option value="Asia/Jakarta">Asia/Jakarta (WIB)</option>
              <option value="Asia/Makassar">Asia/Makassar (WITA)</option>
              <option value="Asia/Jayapura">Asia/Jayapura (WIT)</option>
            </select>
          </label>
        </div>

        <Button
          className="touch-target mt-5 h-10 gap-2 rounded-lg px-4 text-xs"
          disabled={savingProfile}
          type="submit"
          variant="primary"
        >
          <Save size={14} />
          {savingProfile ? "Menyimpan..." : "Simpan pengaturan"}
        </Button>
      </form>

      <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
        <section id="classes" className={`rounded-xl border border-[#dbe4ef] bg-white p-6 max-[760px]:p-4 ${mobileSection === "classes" ? "" : "max-[760px]:hidden"}`}>
          <h2 className="m-0 text-base font-bold text-[#0f172a]">
            Jadwal kuliah mingguan ({schedules.length})
          </h2>

          <ul className="mt-4 flex flex-col gap-2 pl-0 list-none">
            {schedules.map((cls) => (
              <li
                key={cls.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-xs"
              >
                <div>
                  <p className="m-0 font-bold text-[#0f172a]">{cls.mata_kuliah}</p>
                  <p className="mt-0.5 mb-0 text-[#475569]">
                    {dayName(cls.hari)} · {cls.jam_mulai}-{cls.jam_selesai}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteClass(cls.id)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#fef2f2] px-2.5 py-1.5 text-[11px] font-semibold text-[#b91c1c] hover:bg-[#fee2e2]"
                  aria-label={`Hapus ${cls.mata_kuliah}`}
                >
                  <Trash2 size={13} /> Hapus
                </button>
              </li>
            ))}
          </ul>

          <form onSubmit={addClass} className="mt-4 flex flex-col gap-2.5 border-t border-[#dbe4ef] pt-4">
            <h3 className="m-0 text-[16px] font-bold">Tambah jadwal kuliah</h3>
            <input
              className="h-10 rounded-lg border border-[#64748b] px-3 text-xs"
              placeholder="Nama mata kuliah"
              aria-label="Nama mata kuliah"
              value={clsName}
              onChange={(e) => setClsName(e.target.value)}
              required
            />
            <div className="grid grid-cols-3 gap-2 max-[760px]:grid-cols-2">
              <select
                className="h-10 rounded-lg border border-[#64748b] bg-white px-2 text-xs max-[760px]:col-span-2"
                value={clsDay}
                onChange={(e) => setClsDay(e.target.value)}
              >
                {DAY_OPTIONS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
              <input
                type="time"
                className="h-10 rounded-lg border border-[#64748b] px-2 text-xs"
                value={clsStart}
                onChange={(e) => setClsStart(e.target.value)}
              />
              <input
                type="time"
                className="h-10 rounded-lg border border-[#64748b] px-2 text-xs"
                value={clsEnd}
                onChange={(e) => setClsEnd(e.target.value)}
              />
            </div>
            <Button className="touch-target h-9 gap-1.5 rounded-lg text-xs" type="submit" variant="outline">
              <Plus size={14} /> Tambah jadwal kuliah
            </Button>
          </form>
        </section>

        <section id="blocked" className={`rounded-xl border border-[#dbe4ef] bg-white p-6 max-[760px]:p-4 ${mobileSection === "blocked" ? "" : "max-[760px]:hidden"}`}>
          <h2 className="m-0 text-base font-bold text-[#0f172a]">
            Blok ujian & libur ({blockedDates.length})
          </h2>

          <ul className="mt-4 flex flex-col gap-2 pl-0 list-none">
            {blockedDates.map((blk) => (
              <li
                key={blk.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs"
              >
                <div>
                  <p className="m-0 font-bold text-[#991b1b]">{blk.judul}</p>
                  <p className="mt-0.5 mb-0 text-[#b91c1c]">
                    {blk.tanggal_mulai} s.d. {blk.tanggal_selesai} · kapasitas{" "}
                    {Math.round(blk.faktor_kapasitas * 100)}%
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteBlocked(blk.id)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#b91c1c] hover:bg-[#fee2e2]"
                  aria-label={`Hapus ${blk.judul}`}
                >
                  <Trash2 size={13} /> Hapus
                </button>
              </li>
            ))}
          </ul>

          <form onSubmit={addBlocked} className="mt-4 flex flex-col gap-2.5 border-t border-[#dbe4ef] pt-4">
            <h3 className="m-0 text-[16px] font-bold">Tambah blok</h3>
            <input
              className="h-10 rounded-lg border border-[#64748b] px-3 text-xs"
              placeholder="Contoh: Minggu UTS Semester Genap"
              aria-label="Judul blok ujian atau libur"
              value={blkTitle}
              onChange={(e) => setBlkTitle(e.target.value)}
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                className="h-10 rounded-lg border border-[#64748b] bg-white px-2 text-xs"
                aria-label="Jenis blok"
                value={blkType}
                onChange={(e) =>
                  setBlkType(e.target.value as "uts" | "uas" | "libur" | "lainnya")
                }
              >
                <option value="uas">UAS</option>
                <option value="uts">UTS</option>
                <option value="libur">Libur</option>
                <option value="lainnya">Lainnya</option>
              </select>
              <select
                className="h-10 rounded-lg border border-[#64748b] bg-white px-2 text-xs"
                aria-label="Kapasitas selama blok"
                value={blkFactor}
                onChange={(e) => setBlkFactor(e.target.value)}
              >
                <option value="0">Kapasitas 0% (tutup penuh)</option>
                <option value="0.3">Kapasitas 30% (musim ujian)</option>
                <option value="0.5">Kapasitas 50%</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                className="h-10 rounded-lg border border-[#64748b] px-2 text-xs"
                aria-label="Tanggal mulai blok"
                value={blkStart}
                onChange={(e) => setBlkStart(e.target.value)}
                required
              />
              <input
                type="date"
                className="h-10 rounded-lg border border-[#64748b] px-2 text-xs"
                aria-label="Tanggal selesai blok"
                value={blkEnd}
                onChange={(e) => setBlkEnd(e.target.value)}
                required
              />
            </div>
            <Button className="touch-target h-9 gap-1.5 rounded-lg text-xs" type="submit" variant="outline">
              <Plus size={14} /> Tambah blok ujian/libur
            </Button>
          </form>
        </section>
      </div>
    </main>
  );
}
