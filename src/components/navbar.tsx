import Link from "next/link";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import Button from "@/components/ui/button";

const links = [
  { label: "Dashboard", href: "/", page: "dashboard" },
  { label: "Papan Job", href: "/jobs", page: "jobs" },
  { label: "Kalender", href: "/#weekly-capacity", page: "calendar" },
  { label: "Ruang Agen", href: "/agent-room", page: "agent-room" },
];

const projects = [
  { name: "Landing page Kopi Senja", meta: "Kopi Senja · Perencanaan" },
  { name: "Poster event kampus", meta: "BEM Fakultas Ilmu Komputer · Perencanaan" },
  { name: "Redesign katalog UMKM", meta: "Batik Laras · Sedang dikerjakan" },
  { name: "Company profile CV Sinar Abadi", meta: "CV Sinar Abadi · Perencanaan" },
];

type NavbarProps = {
  variant?: "top" | "sidebar";
  activePage?: "dashboard" | "jobs" | "agent-room";
  sidebarOpen?: boolean;
  selectedProject?: string | null;
  deletedProjects?: string[];
  onNewChat?: () => void;
  onSelectProject?: (project: string) => void;
  onDeleteProject?: (project: string) => void;
};

export default function Navbar({
  variant = "top",
  activePage = "dashboard",
  sidebarOpen = true,
  selectedProject,
  deletedProjects = [],
  onNewChat,
  onSelectProject,
  onDeleteProject,
}: NavbarProps) {
  if (variant === "sidebar") {
    return (
      <aside
        className={`flex h-screen shrink-0 flex-col overflow-hidden border-r border-[#dbe4ef] bg-white transition-[width,transform] duration-300 ease-in-out motion-reduce:transition-none max-[760px]:absolute max-[760px]:inset-y-0 max-[760px]:left-0 max-[760px]:z-30 max-[760px]:w-[280px] max-[760px]:shadow-xl ${
          sidebarOpen
            ? "w-[280px] translate-x-0"
            : "w-0 -translate-x-full max-[760px]:-translate-x-full"
        }`}
        aria-hidden={!sidebarOpen}
        inert={!sidebarOpen}
      >
        <div className="px-3 pt-[13px]">
          <Link
            className="inline-block text-[20px] font-extrabold tracking-[-1.2px] text-[#0f172a] no-underline"
            href="/"
            aria-label="GigPlan beranda"
          >
            Gig<span className="text-[#4f46e5]">Plan</span>
          </Link>
          <Button
            className="mt-[9px] h-11 w-full gap-2 rounded-lg text-sm"
            onClick={onNewChat}
            variant="outline"
          >
            <Plus size={17} aria-hidden="true" />
            Chat baru
          </Button>
        </div>

        <nav
          className="mt-3 flex flex-col gap-1 px-3"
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

        <section className="mt-3 flex min-h-0 flex-1 flex-col border-t border-[#dbe4ef] px-3 pt-[14px]">
          <h2 className="mb-2 px-1 text-xs font-bold text-[#475569]">
            Chat dan tugas
          </h2>
          <div className="flex min-h-0 flex-col gap-1 overflow-y-auto">
            {projects
              .filter(({ name }) => !deletedProjects.includes(name))
              .map(({ name }) => (
                <div className="group flex items-center gap-1" key={name}>
                  <Button
                    className="min-w-0 flex-1 justify-start truncate rounded-md px-[10px] py-[10px] text-left text-[14px] leading-5"
                    onClick={() => onSelectProject?.(name)}
                    variant={selectedProject === name ? "selected" : "ghost"}
                    aria-pressed={selectedProject === name}
                  >
                    {name}
                  </Button>
                  <Button
                    aria-label={`Hapus riwayat chat ${name}`}
                    className="size-8 shrink-0 rounded-md p-2 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 max-[760px]:opacity-100"
                    onClick={() => onDeleteProject?.(name)}
                    title="Hapus riwayat chat"
                    variant="danger"
                  >
                    <Trash2 size={16} aria-hidden="true" />
                  </Button>
                </div>
              ))}
          </div>
        </section>

        <div className="border-t border-[#dbe4ef] px-3 pt-[10px] pb-5">
         
          <div className="mt-[14px] flex items-center gap-2">
            <span
              className="grid size-[33px] place-items-center rounded-full border border-[#cbd5e1] bg-[#f1f5f9] text-[11px] font-bold text-[#475569]"
              aria-hidden="true"
            >
              RP
            </span>
            <span className="text-[13px] font-semibold text-[#0f172a]">
              Rani Prameswari
            </span>
            <ChevronDown size={15} className="text-[#475569]" aria-hidden="true" />
          </div>
        </div>
      </aside>
    );
  }

  return (
    <header className="sticky top-0 z-20 h-[65px] border-b border-[#dbe4ef] bg-white">
      <div className="mx-auto flex h-full w-[calc(100%-48px)] max-w-[1152px] items-center gap-[26px] max-[760px]:w-[calc(100%-32px)] max-[760px]:gap-[14px] max-[420px]:gap-[6px]">
        <Link
          className="shrink-0 text-[22px] font-extrabold tracking-[-1.3px] text-[#0f172a] no-underline max-[420px]:text-[19px]"
          href="/"
          aria-label="GigPlan beranda"
        >
          Gig<span className="text-[#4f46e5]">Plan</span>
        </Link>

        <nav
          className="flex items-center gap-[5px] overflow-x-auto max-[760px]:gap-0"
          aria-label="Navigasi utama"
        >
          {links.map(({ label, href, page }) => {
            const active = page === activePage;
            return (
              <Link
                key={page}
                className={`whitespace-nowrap rounded-[7px] px-[13px] py-[11px] text-[14px] font-semibold no-underline hover:bg-[#eef2ff] hover:text-[#3730a3] max-[760px]:px-[9px] max-[760px]:text-[12px] max-[420px]:px-[7px] max-[420px]:text-[11px] ${
                  active ? "bg-[#eef2ff] text-[#3730a3]" : "text-[#475569]"
                }`}
                href={href}
                aria-current={active ? "page" : undefined}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-[13px] whitespace-nowrap max-[760px]:gap-2">
          
          <span
            className="grid size-[33px] place-items-center rounded-full border border-[#cbd5e1] bg-[#f1f5f9] text-[11px] font-bold text-[#475569]"
            aria-hidden="true"
          >
            RP
          </span>
          <span className="text-[13px] font-semibold text-[#0f172a] max-[760px]:hidden">
            Rani Prameswari
          </span>
          <ChevronDown
            className="text-[#475569] max-[760px]:hidden"
            size={15}
            aria-hidden="true"
          />
        </div>
      </div>
    </header>
  );
}
