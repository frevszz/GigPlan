import { SignIn } from "@clerk/nextjs";
import Image from "next/image";
import Link from "next/link";
import { LockKeyhole, Mail, Smartphone } from "lucide-react";
import { isClerkConfigured } from "@/lib/utils/env";

const clerkAppearance = {
  variables: {
    borderRadius: "0.5rem",
    colorBackground: "#ffffff",
    colorInputBackground: "#ffffff",
    colorInputText: "#0f172a",
    colorPrimary: "#4f46e5",
    colorText: "#0f172a",
    colorTextSecondary: "#475569",
    fontFamily: "var(--font-satoshi)",
  },
  elements: {
    rootBox: "w-full",
    card: "w-full max-w-none bg-transparent p-0 shadow-none",
    headerTitle: "hidden",
    headerSubtitle: "hidden",
    formFieldLabel: "text-xs font-medium text-[#0f172a]",
    formFieldInput: "h-[46px] border-[#94a3b8] shadow-none",
    formButtonPrimary:
      "h-[45px] rounded-md bg-[#4f46e5] text-sm font-semibold shadow-none hover:bg-[#4338ca]",
    footer: "hidden",
  },
};

export default function SignInPage() {
  const clerkReady = isClerkConfigured();

  return (
    <main className="grid min-h-screen grid-cols-1 bg-[#eeedf5] lg:grid-cols-[45%_55%] max-[760px]:bg-[#eeedf5]">
      <aside className="mobile-auth-aside flex min-h-[350px] flex-col justify-between bg-[#0f172a] px-8 py-8 text-white sm:px-20 sm:py-15 lg:min-h-screen max-[760px]:min-h-[365px] max-[760px]:rounded-b-[24px] max-[760px]:px-6 max-[760px]:pt-8 max-[760px]:pb-0">
        <Link
          href="/"
          className="w-fit text-4xl font-extrabold tracking-tight text-white no-underline max-[760px]:mx-auto max-[760px]:text-[16px]"
        >
          Gig<span className="text-[#a5b4fc]">Plan</span>
        </Link>
        <div className="my-auto w-full max-w-[470px] max-[760px]:flex max-[760px]:justify-center">
          <div className="max-[760px]:hidden">
          <h1 className="m-0 text-3xl leading-[1.2] font-bold tracking-tight text-white sm:text-4xl">
            Rencanakan Proyek Freelance dengan Kapasitas yang Pasti.
          </h1>
          <p className="mt-3 text-md leading-6 text-[#cbd5e1]">
            Analisis brief, hitung kisaran harga, dan periksa ketersediaan waktu
            terhadap jadwal kuliah maupun pekan ujian secara terstruktur.
          </p>
          </div>
          <Image
            src="/image/assets/imageLogin.png"
            alt=""
            width={375}
            height={283}
            priority
            className="mx-auto mt-12 hidden h-auto w-full max-w-[370px] lg:block max-[760px]:mt-2 max-[760px]:block max-[760px]:max-w-[230px]"
          />
        </div>
        {!clerkReady && (
          <p className="m-0 hidden text-xs text-[#94a3b8] sm:block">
            Prototipe desain GigPlan. Data dummy sintetis, aksi disimulasikan.
          </p>
        )}
      </aside>

      <section className="relative flex items-center justify-center bg-white px-6 py-12 sm:px-10 lg:min-h-screen max-[760px]:-mt-[56px] max-[760px]:items-start max-[760px]:rounded-t-[20px] max-[760px]:bg-[#eeedf5] max-[760px]:px-0 max-[760px]:pt-0 max-[760px]:pb-0">
        <div className="w-full max-w-[400px] max-[760px]:min-h-[calc(100dvh-309px)] max-[760px]:max-w-none max-[760px]:rounded-[20px] max-[760px]:bg-white max-[760px]:px-5 max-[760px]:pt-5 max-[760px]:pb-6 max-[760px]:shadow-[0_8px_24px_rgba(15,23,42,0.12)]">
          <h2 className="m-0 text-[30px] leading-tight font-bold tracking-tight text-[#0f172a] max-[760px]:text-center">
            Masuk ke GigPlan
          </h2>
          <p className="mt-1 mb-0 text-[15px] leading-6 text-[#475569] max-[760px]:text-center">
            {clerkReady
              ? "Masuk untuk mengelola brief, harga, kalender, dan persetujuan proyekmu."
              : "Gunakan akun dummy untuk mencoba alur brief, harga, kalender, dan persetujuan."}
          </p>

          {clerkReady ? (
            <div className="mt-6 max-[760px]:-mx-5 max-[760px]:flex max-[760px]:justify-center">
              <SignIn appearance={clerkAppearance} />
            </div>
          ) : (
            <div className="mt-6">
              <div className="flex flex-col gap-3">
                <label className="flex flex-col gap-1.5 text-xs font-semibold">
                  Email
                  <span className="flex h-[46px] items-center gap-2 rounded-lg border border-[#e2e4ec] bg-[#f1f1f6] px-3 text-[#64748b] focus-within:border-[#4f46e5] focus-within:ring-2 focus-within:ring-[#c7d2fe]">
                    <Mail size={16} aria-hidden="true" />
                    <input className="min-w-0 flex-1 bg-transparent text-sm font-normal outline-none" type="email" placeholder="nama@email.com" autoComplete="email" required />
                  </span>
                </label>
                <label className="flex flex-col gap-1.5 text-xs font-semibold">
                  Kata sandi
                  <span className="flex h-[46px] items-center gap-2 rounded-lg border border-[#e2e4ec] bg-[#f1f1f6] px-3 text-[#64748b] focus-within:border-[#4f46e5] focus-within:ring-2 focus-within:ring-[#c7d2fe]">
                    <LockKeyhole size={16} aria-hidden="true" />
                    <input className="min-w-0 flex-1 bg-transparent text-sm font-normal outline-none" type="password" placeholder="Masukkan kata sandi" autoComplete="current-password" required />
                  </span>
                </label>
                <Link href="/" className="mt-0.5 flex h-12 items-center justify-center rounded-lg bg-[#4f46e5] text-sm font-semibold text-white no-underline hover:bg-[#4338ca]">
                  Masuk
                </Link>
              <p className="mt-3 mb-0 text-center text-sm text-[#475569]">
                Belum punya akun? <Link href="/sign-up" className="font-semibold text-[#2563eb] no-underline">Daftar</Link>
              </p>
              <div className="mt-4 flex items-center gap-3 text-xs text-[#64748b]">
                <span className="h-px flex-1 bg-[#e2e4ec]" />Cara masuk lainnya<span className="h-px flex-1 bg-[#e2e4ec]" />
              </div>
              <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                {[
                  ["f", "Facebook", "bg-[#eff6ff] text-[#1877f2]"],
                  ["♥", "Twitter", "bg-[#effaff] text-[#1596d4]"],
                  ["M", "Gmail", "bg-[#fff1f0] text-[#ea4335]"],
                  ["phone", "Nomor HP", "bg-[#f3efff] text-[#6d4aff]"],
                ].map(([icon, label, colors]) => (
                  <div className="flex flex-col items-center gap-1.5 text-[11px] font-semibold text-[#334155]" key={label}>
                    <span className={`grid size-11 place-items-center rounded-xl border border-[#dbe4ef] text-base ${colors}`}>
                      {icon === "phone" ? <Smartphone size={17} aria-hidden="true" /> : icon}
                    </span>
                    {label}
                  </div>
                ))}
              </div>
              <p className="mt-3 mb-0 text-center text-[10px] leading-4 text-[#64748b]">
                Mode demo lokal aktif otomatis tanpa perlu login sungguhan.
              </p>
            </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
