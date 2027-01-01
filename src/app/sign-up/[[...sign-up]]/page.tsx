import { SignUp } from "@clerk/nextjs";
import Image from "next/image";
import Link from "next/link";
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

export default function SignUpPage() {
  const clerkReady = isClerkConfigured();

  return (
    <main className="grid min-h-screen grid-cols-1 lg:grid-cols-[45%_55%]">
      <aside className="flex min-h-[350px] flex-col justify-between bg-[#0f172a] px-8 py-8 text-white sm:px-20 sm:py-15 lg:min-h-screen">
        <Link
          href="/"
          className="w-fit text-4xl font-extrabold tracking-tight text-white no-underline"
        >
          Gig<span className="text-[#a5b4fc]">Plan</span>
        </Link>
        <div className="my-auto w-full max-w-[470px]">
          <h1 className="m-0 text-3xl leading-[1.2] font-bold tracking-tight text-white sm:text-4xl">
            Rencanakan Proyek Freelance dengan Kapasitas yang Pasti.
          </h1>
          <p className="mt-3 text-md leading-6 text-[#cbd5e1]">
            Analisis brief, hitung kisaran harga, dan periksa ketersediaan waktu
            terhadap jadwal kuliah maupun pekan ujian secara terstruktur.
          </p>
          <Image
            src="/image/assets/imageLogin.png"
            alt=""
            width={375}
            height={283}
            priority
            className="mx-auto mt-12 hidden h-auto w-full max-w-[370px] lg:block"
          />
        </div>
        {!clerkReady && (
          <p className="m-0 hidden text-xs text-[#94a3b8] sm:block">
            Prototipe desain GigPlan. Data dummy sintetis, aksi disimulasikan.
          </p>
        )}
      </aside>

      <section className="flex items-center justify-center bg-white px-6 py-12 sm:px-10 lg:min-h-screen">
        <div className="w-full max-w-[400px]">
          <h2 className="m-0 text-[30px] leading-tight font-bold tracking-tight text-[#0f172a]">
            {clerkReady ? "Daftar ke GigPlan" : "Daftar akun dummy"}
          </h2>
          <p className="mt-1 mb-0 text-[15px] leading-6 text-[#475569]">
            {clerkReady
              ? "Buat akun untuk mulai mengelola proyek dan jadwal freelance."
              : "Di prototipe ini pendaftaran langsung membuka dashboard. Tidak ada akun sungguhan yang disimpan."}
          </p>

          {clerkReady ? (
            <div className="mt-6">
              <SignUp appearance={clerkAppearance} />
            </div>
          ) : (
            <div className="mt-6">
              <p className="m-0 text-sm leading-6 text-[#475569]">
                Clerk belum dikonfigurasi di <code>.env.local</code>. Mode demo
                lokal aktif otomatis tanpa perlu login.
              </p>
              <Link
                href="/"
                className="mt-5 flex h-11 w-full items-center justify-center rounded-lg bg-[#4f46e5] text-sm font-semibold text-white no-underline hover:bg-[#4338ca]"
              >
                Buka Dashboard Demo
              </Link>
            </div>
          )}

          <p className="mt-5 mb-0 text-sm text-[#475569]">
            Sudah punya akun?{" "}
            <Link
              href="/sign-in"
              className="text-[#4f46e5] underline underline-offset-2"
            >
              {clerkReady ? "Masuk" : "Masuk dengan akun dummy"}
            </Link>
          </p>

          {!clerkReady && (
            <p className="mt-5 mb-0 text-xs leading-5 text-[#64748b]">
              Prototipe desain. Pendaftaran, login, dan seluruh data
              disimulasikan di peramban.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
