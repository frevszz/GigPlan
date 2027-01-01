import Link from "next/link";
import { SignIn } from "@clerk/nextjs";
import { isClerkConfigured } from "@/lib/utils/env";

export default function SignInPage() {
  const clerkReady = isClerkConfigured();

  return (
    <main className="grid min-h-screen grid-cols-1 bg-[#f8fafc] md:grid-cols-[0.9fr_1.1fr]">
      <section className="flex flex-col justify-between border-r border-[#dbe4ef] bg-[#eef2ff] p-10">
        <Link
          href="/"
          className="text-2xl font-extrabold tracking-tight text-[#0f172a] no-underline"
        >
          Gig<span className="text-[#4f46e5]">Plan</span>
        </Link>
        <div>
          <h1 className="m-0 text-3xl leading-tight font-bold tracking-tight text-[#0f172a]">
            Rencanakan proyek freelance dengan kapasitas kuliah yang jelas.
          </h1>
          <p className="mt-4 text-sm leading-6 text-[#475569]">
            Analisis brief klien, hitung kisaran harga berdasar tarifmu, dan cek
            bentrok jadwal kuliah atau UAS sebelum menyetujui proyek.
          </p>
        </div>
        <p className="m-0 text-xs text-[#64748b]">
          Seluruh data demo bersifat sintetis/fiktif.
        </p>
      </section>

      <section className="flex items-center justify-center p-8">
        {clerkReady ? (
          <SignIn />
        ) : (
          <div className="w-full max-w-md rounded-2xl border border-[#dbe4ef] bg-white p-8">
            <h2 className="m-0 text-2xl font-bold text-[#0f172a]">
              Masuk ke GigPlan
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#475569]">
              Clerk belum dikonfigurasi di <code>.env.local</code>, jadi mode
              demo lokal aktif otomatis tanpa perlu login.
            </p>
            <Link
              href="/"
              className="mt-5 flex h-11 w-full items-center justify-center rounded-lg bg-[#4f46e5] text-sm font-semibold text-white no-underline hover:bg-[#4338ca]"
            >
              Masuk ke Dashboard (Akun Demo)
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
