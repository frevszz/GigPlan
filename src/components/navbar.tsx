"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  BriefcaseBusiness,
  CalendarDays,
  ChevronDown,
  House,
  LogOut,
  MessageSquareText,
  Plus,
  RotateCcw,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import { SignOutButton } from "@clerk/nextjs";
import Button from "@/components/ui/button";

export interface NavbarThreadItem {
  id: string;
  judul: string;
  job_id: string | null;
  job_klien?: string | null;
  job_status?: string | null;
}

const links = [
  { label: "Dashboard", href: "/", page: "dashboard" },
  { label: "Papan Job", href: "/jobs", page: "jobs" },
  { label: "Kalender", href: "/calendar", page: "calendar" },
  { label: "Ruang Agen", href: "/agent-room", page: "agent-room" },
] as const;

type NavPage = "dashboard" | "jobs" | "calendar" | "agent-room" | "settings";

type NavbarProps = {
  variant?: "top" | "sidebar";
  activePage?: NavPage;
  mobileProfile?: boolean;
  mobileDashboardHeader?: boolean;
  sidebarOpen?: boolean;
  onCloseSidebar?: () => void;
  threads?: NavbarThreadItem[];
  selectedThreadId?: string | null;
  onNewChat?: () => void;
  onSelectThread?: (threadId: string) => void;
  onDeleteThread?: (threadId: string, title: string) => void;
};

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "GP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProfileDropdown({
  variant = "top",
  mobileDashboardHeader = false,
  onModeChange,
}: {
  variant?: "top" | "sidebar";
  mobileDashboardHeader?: boolean;
  onModeChange?: (mode: "local" | "supabase") => void;
}) {
  const [profileName, setProfileName] = useState("Username");
  const [modeLabel, setModeLabel] = useState<"local" | "supabase">("local");
  const [clerkActive, setClerkActive] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active || !json?.data) return;
        if (json.data.nama) setProfileName(json.data.nama);
        if (json.meta?.integrations?.storage_mode) {
          const mode = json.meta.integrations.storage_mode;
          if (mode === "local" || mode === "supabase") {
            setModeLabel(mode);
            onModeChange?.(mode);
          }
        }
        if (json.meta?.integrations?.clerk === "configured") {
          setClerkActive(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [onModeChange]);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  async function handleResetDemo() {
    if (!window.confirm("Kembalikan seluruh data demo ke kondisi awal?")) return;
    setResetting(true);
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      if (res.ok) {
        window.location.reload();
      }
    } finally {
      setResetting(false);
      setMenuOpen(false);
    }
  }

  const initials = getInitials(profileName);
  const visibilityClass = mobileDashboardHeader ? "" : "max-[760px]:hidden";

  return (
    <div className={`relative ${visibilityClass}`} ref={menuRef}>
      <button
        type="button"
        onClick={() => setMenuOpen((o) => !o)}
        className="touch-target flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-[#f1f5f9]"
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        aria-label={`Buka menu profil ${profileName}`}
      >
        <span
          className="grid size-[33px] shrink-0 place-items-center rounded-full border border-[#cbd5e1] bg-[#f1f5f9] text-[11px] font-bold text-[#475569]"
          aria-hidden="true"
        >
          {initials}
        </span>
        <span className={`text-[13px] font-semibold text-[#0f172a] ${variant === "sidebar" ? "" : "max-[760px]:hidden"}`}>
          {profileName}
        </span>
        <ChevronDown
          className={`text-[#475569] ${variant === "sidebar" ? "" : "max-[760px]:hidden"}`}
          size={15}
          aria-hidden="true"
        />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className={`absolute z-40 mt-2 w-60 rounded-xl border border-[#dbe4ef] bg-white p-2 shadow-lg ${
            variant === "sidebar" ? "bottom-full left-0 mb-2 mt-0" : "right-0"
          }`}
        >
          <div className="border-b border-[#dbe4ef] px-3 py-2">
            <p className="m-0 text-xs font-bold text-[#0f172a]">{profileName}</p>
            <p className="mt-0.5 mb-0 text-[11px] text-[#64748b]">
              {modeLabel === "supabase"
                ? "Terhubung Supabase + Clerk"
                : "Mode Demo Lokal (data sintetis)"}
            </p>
          </div>
          <Link
            href="/settings"
            onClick={() => setMenuOpen(false)}
            role="menuitem"
            className="touch-target mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-[#0f172a] no-underline hover:bg-[#f1f5f9]"
          >
            <Settings size={14} aria-hidden="true" />
            Pengaturan & Jadwal Kuliah
          </Link>
          <button
            type="button"
            role="menuitem"
            disabled={resetting}
            onClick={handleResetDemo}
            className="touch-target mt-0.5 flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#b91c1c] hover:bg-[#fef2f2] disabled:opacity-60"
          >
            <RotateCcw size={14} aria-hidden="true" />
            {resetting ? "Mereset..." : "Reset Data Demo"}
          </button>
          {clerkActive && (
            <SignOutButton redirectUrl="/sign-in">
              <button
                type="button"
                role="menuitem"
                className="touch-target mt-0.5 flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-[#475569] hover:bg-[#f1f5f9]"
              >
                <LogOut size={14} aria-hidden="true" />
                Keluar
              </button>
            </SignOutButton>
          )}
        </div>
      )}
    </div>
  );
}

function MobileBottomNav({ activePage }: { activePage: NavPage }) {
  const active = activePage === "settings" ? "dashboard" : activePage;
  return (
    <nav
      aria-label="Navigasi seluler"
      className="mobile-bottom-nav fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[#dbe4ef] bg-white px-2 pt-1.5 pb-[calc(env(safe-area-inset-bottom)+22px)]"
    >
      {[
        { label: "Dashboard", href: "/", page: "dashboard", Icon: House },
        { label: "Papan Job", href: "/jobs", page: "jobs", Icon: BriefcaseBusiness },
        { label: "Kalender", href: "/calendar", page: "calendar", Icon: CalendarDays },
        { label: "Ruang Agen", href: "/agent-room", page: "agent-room", Icon: MessageSquareText },
      ].map(({ label, href, page, Icon }) => (
        <Link
          key={page}
          aria-current={page === active ? "page" : undefined}
          className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium no-underline ${
            page === active ? "text-[#3730a3]" : "text-[#475569]"
          }`}
          href={href}
        >
          <span
            className={`grid size-9 place-items-center rounded-xl ${
              page === active ? "bg-[#eef2ff]" : ""
            }`}
          >
            <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
          </span>
          {label}
        </Link>
      ))}
    </nav>
  );
}

export default function Navbar({
  variant = "top",
  activePage = "dashboard",
  mobileProfile = false,
  mobileDashboardHeader = false,
  sidebarOpen = true,
  onCloseSidebar,
  threads = [],
  selectedThreadId,
  onNewChat,
  onSelectThread,
  onDeleteThread,
}: NavbarProps) {
  const [modeLabel, setModeLabel] = useState<"local" | "supabase">("local");

  if (variant === "sidebar") {
    return (
      <>
        <aside
          className={`agent-room-sidebar flex h-dvh shrink-0 flex-col overflow-hidden [@media(max-height:500px)]:overflow-y-auto border-r border-[#dbe4ef] bg-white transition-[width,transform,translate] duration-300 ease-in-out motion-reduce:transition-none max-[760px]:fixed max-[760px]:inset-y-0 max-[760px]:left-0 max-[760px]:z-40 max-[760px]:h-[100dvh] max-[760px]:w-[min(356px,82vw)] max-[760px]:rounded-r-[24px] max-[760px]:border-r-0 max-[760px]:shadow-xl ${
            sidebarOpen
              ? "w-[280px] translate-x-0"
              : "w-0 -translate-x-full max-[760px]:-translate-x-full"
          }`}
          aria-hidden={!sidebarOpen}
          inert={!sidebarOpen}
          aria-label="Menu Ruang Agen"
        >
        <div className="hidden items-center justify-between px-[18px] pt-6 max-[760px]:flex max-[760px]:pt-0">
          <h2 className="m-0 text-[22px] font-bold tracking-[-0.5px]">Ruang Agen</h2>
          <button
            type="button"
            className="grid size-11 place-items-center rounded-full border border-[#dbe4ef] bg-white text-[#3730a3]"
            aria-label="Tutup menu Ruang Agen"
            onClick={onCloseSidebar}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="px-3 pt-[13px] max-[760px]:pt-3">
          <Link
            className="inline-block text-[20px] font-extrabold tracking-[-1.2px] text-[#0f172a] no-underline max-[760px]:hidden"
            href="/"
            aria-label="GigPlan beranda"
          >
            Gig<span className="text-[#4f46e5]">Plan</span>
          </Link>
          <Button
            className="mt-[9px] h-11 w-full gap-2 rounded-lg text-sm"
            onClick={() => {
              onNewChat?.();
              if (window.matchMedia("(max-width: 760px)").matches) {
                onCloseSidebar?.();
              }
            }}
            variant="outline"
          >
            <Plus size={17} aria-hidden="true" />
            Chat baru
          </Button>
        </div>

        <div className="mx-3 mt-4 hidden flex-col gap-1.5 max-[760px]:flex">
          <Link href="/calendar" onClick={onCloseSidebar} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-[#0f172a] no-underline hover:bg-[#f1f5f9]">
            <CalendarDays size={17} aria-hidden="true" />
            <span>Dijadwalkan<small className="mt-0.5 block text-xs font-normal text-[#64748b]">Lihat blok kerja yang sudah dijadwalkan</small></span>
          </Link>
          <Link href="/settings" onClick={onCloseSidebar} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-[#0f172a] no-underline hover:bg-[#f1f5f9]">
            <Settings size={17} aria-hidden="true" />
            <span>Sesuaikan<small className="mt-0.5 block text-xs font-normal text-[#64748b]">Pengaturan menu Ruang Agen</small></span>
          </Link>
        </div>

        <nav
          className="mt-3 flex flex-col gap-1 px-3 max-[760px]:hidden"
          aria-label="Navigasi utama"
        >
          {links.map(({ label, href, page }) => {
            const active = page === activePage;
            return (
              <Link
                key={page}
                className={`rounded-md px-[10px] py-[11px] text-sm font-semibold no-underline ${
                  active
                    ? "bg-[#eef2ff] text-[#3730a3]"
                    : "text-[#475569] hover:bg-[#f1f5f9]"
                }`}
                href={href}
                aria-current={active ? "page" : undefined}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        <section className="mt-3 flex min-h-0 flex-1 flex-col border-t [@media(max-height:500px)]:min-h-fit [@media(max-height:500px)]:flex-none border-[#dbe4ef] px-3 pt-[14px]">
          <h2 className="mb-2 px-1 text-xs font-bold text-[#475569]">
            <span className="max-[760px]:hidden">Chat dan tugas</span>
            <span className="hidden max-[760px]:inline">Riwayat chat</span>
          </h2>
          <div className="flex min-h-0 flex-col gap-1 overflow-y-auto">
            {threads.length === 0 ? (
              <p className="px-2 py-2 text-xs text-[#64748b]">
                Belum ada riwayat obrolan.
              </p>
            ) : (
              threads.map((thread) => (
                <div className="group flex items-center gap-1" key={thread.id}>
                  <Button
                    className="touch-target min-w-0 flex-1 justify-start truncate rounded-md px-[10px] py-[10px] text-left text-[14px] leading-5"
                    onClick={() => {
                      onSelectThread?.(thread.id);
                      if (window.matchMedia("(max-width: 760px)").matches) {
                        onCloseSidebar?.();
                      }
                    }}
                    variant={selectedThreadId === thread.id ? "selected" : "ghost"}
                    aria-pressed={selectedThreadId === thread.id}
                  >
                    <span className="truncate">{thread.judul}</span>
                  </Button>
                  <Button
                    aria-label={`Hapus riwayat chat ${thread.judul}`}
                    className="touch-target size-8 shrink-0 rounded-md p-2 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 max-[760px]:opacity-100 pointer-coarse:opacity-100"
                    onClick={() => onDeleteThread?.(thread.id, thread.judul)}
                    title="Hapus riwayat chat"
                    variant="danger"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </section>

        <div className="border-t border-[#dbe4ef] px-3 pt-[10px] pb-4">
          <ProfileDropdown
            variant={variant}
            mobileDashboardHeader
            onModeChange={setModeLabel}
          />
        </div>
        </aside>
        {sidebarOpen && (
          <button
            type="button"
            className="fixed inset-0 z-30 hidden bg-[#0f172a]/60 max-[760px]:block"
            aria-label="Tutup menu Ruang Agen"
            onClick={onCloseSidebar}
          />
        )}
        {!sidebarOpen && <MobileBottomNav activePage={activePage} />}
      </>
    );
  }

  return (
    <>
    <header className={`${mobileProfile ? "mobile-profile-header max-[760px]:h-[88px]" : "mobile-hidden-header max-[760px]:h-[40px] max-[760px]:invisible"} sticky top-0 z-20 h-[65px] border-b border-[#dbe4ef] bg-white max-[760px]:border-0`}>
      <div className="mx-auto flex h-full w-[calc(100%-48px)] max-w-[1152px] items-center gap-[26px] max-[900px]:gap-[12px] max-[760px]:w-[calc(100%-32px)] max-[760px]:justify-end max-[760px]:gap-[14px] max-[420px]:gap-[6px]">
        <Link
          className="shrink-0 text-[22px] font-extrabold tracking-[-1.3px] text-[#0f172a] no-underline max-[760px]:hidden max-[420px]:text-[19px]"
          href="/"
          aria-label="GigPlan beranda"
        >
          Gig<span className="text-[#4f46e5]">Plan</span>
        </Link>

        <nav
          className="flex items-center gap-[5px] overflow-x-auto max-[760px]:hidden"
          aria-label="Navigasi utama"
        >
          {links.map(({ label, href, page }) => {
            const active = page === activePage;
            return (
              <Link
                key={page}
                className={`whitespace-nowrap rounded-[7px] px-[13px] py-[11px] text-[14px] font-semibold no-underline hover:bg-[#eef2ff] hover:text-[#3730a3] max-[900px]:px-[7px] max-[760px]:px-[9px] max-[760px]:text-[12px] max-[420px]:px-[7px] max-[420px]:text-[11px] ${
                  active ? "bg-[#eef2ff] text-[#3730a3]" : "text-[#475569]"
                }`}
                href={href}
                aria-current={active ? "page" : undefined}
              >
                {label}
              </Link>
            );
          })}
          <Link
            className={`whitespace-nowrap rounded-[7px] px-[13px] py-[11px] text-[14px] font-semibold no-underline hover:bg-[#eef2ff] hover:text-[#3730a3] max-[900px]:px-[7px] max-[760px]:px-[9px] max-[760px]:text-[12px] max-[420px]:hidden ${
              activePage === "settings"
                ? "bg-[#eef2ff] text-[#3730a3]"
                : "text-[#475569]"
            }`}
            href="/settings"
            aria-current={activePage === "settings" ? "page" : undefined}
          >
            Pengaturan
          </Link>
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2 whitespace-nowrap">
          {mobileDashboardHeader && (
            <span className="hidden rounded-md bg-[#f1f5f9] px-2 py-1 text-[11px] font-semibold text-[#475569] max-[760px]:inline-block">
              {modeLabel === "supabase" ? "Terhubung" : "Data dummy"}
            </span>
          )}
          <ProfileDropdown
            variant={variant}
            mobileDashboardHeader={mobileDashboardHeader}
            onModeChange={setModeLabel}
          />
        </div>
      </div>
    </header>
    <MobileBottomNav activePage={activePage} />
    </>
  );
}
