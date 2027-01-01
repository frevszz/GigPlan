import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Smartphone } from "lucide-react";

export const metadata: Metadata = {
  title: "Selamat datang | GigPlan",
  description: "Atur proyek freelance dan kapasitasmu bersama GigPlan.",
};

export default function WelcomePage() {
  return (
    <main className="min-h-screen bg-[#eeedf5] px-5 pb-10 max-[760px]:px-0">
      <div className="mx-auto max-w-[440px]">
        <div className="relative flex h-[365px] items-end justify-center overflow-hidden rounded-b-[24px] bg-[#0f172a] px-5 max-[760px]:rounded-b-[24px]">
          <Link
            href="/"
            className="absolute top-[78px] left-1/2 z-20 -translate-x-1/2 text-[16px] font-bold text-white no-underline"
          >
            Gig<span className="text-[#a5b4fc]">Plan</span>
          </Link>
          <Image
            src="/image/assets/imageLogin.png"
            alt=""
            width={375}
            height={283}
            priority
            className="relative z-10 mb-0 h-auto w-full max-w-[270px]"
          />
        </div>
        <section className="relative z-20 -mt-[56px] rounded-[20px] bg-white px-5 pt-5 pb-6 text-center shadow-[0_8px_24px_rgba(15,23,42,0.12)]">
          <h1 className="m-0 text-[27px] leading-tight font-bold tracking-[-0.8px]">
            Selamat datang di GigPlan
          </h1>
          <p className="mt-2 mb-0 text-[15px] leading-[1.5] text-[#475569]">
            Rencanakan proyek freelance, cek kapasitas, dan atur jadwalmu dalam
            satu tempat.
          </p>
          <div className="mt-3 flex flex-col gap-3">
            <Link
              href="/sign-in"
              className="flex h-12 items-center justify-center rounded-lg bg-[#4f46e5] text-sm font-semibold text-white no-underline hover:bg-[#4338ca]"
            >
              Masuk
            </Link>
            <Link
              href="/sign-up"
              className="flex h-11 items-center justify-center rounded-lg border border-[#a5b4fc] text-sm font-semibold text-[#3730a3] no-underline hover:bg-[#eef2ff]"
            >
              Daftar
            </Link>
          </div>
          <div className="mt-4 flex items-center gap-3 text-xs text-[#64748b]">
            <span className="h-px flex-1 bg-[#e2e4ec]" />
            Cara masuk lainnya
            <span className="h-px flex-1 bg-[#e2e4ec]" />
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2 text-center">
            {[
              ["f", "Facebook", "bg-[#eff6ff] text-[#1877f2]"],
              ["♥", "Twitter", "bg-[#effaff] text-[#1596d4]"],
              ["M", "Gmail", "bg-[#fff1f0] text-[#ea4335]"],
              ["phone", "Nomor HP", "bg-[#f3efff] text-[#6d4aff]"],
            ].map(([icon, label, colors]) => (
              <div
                className="flex flex-col items-center gap-1.5 text-[11px] font-semibold text-[#334155]"
                key={label}
              >
                <span
                  className={`grid size-11 place-items-center rounded-xl border border-[#dbe4ef] text-base ${colors}`}
                  aria-hidden="true"
                >
                  {icon === "phone" ? (
                    <Smartphone size={17} aria-hidden="true" />
                  ) : (
                    icon
                  )}
                </span>
                {label}
              </div>
            ))}
          </div>
        </section>
        <p className="mt-4 text-center text-xs text-[#64748b]">
          Mode demo · Gunakan data dummy untuk mencoba GigPlan.
        </p>
      </div>
    </main>
  );
}
