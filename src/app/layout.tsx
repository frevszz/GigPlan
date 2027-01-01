import type { Metadata } from "next";
import localFont from "next/font/local";
import AuthProvider from "@/components/auth-provider";
import "./globals.css";

const satoshi = localFont({
  src: "../../public/fonts/Satoshi_Complete/Fonts/WEB/fonts/Satoshi-Variable.woff2",
  variable: "--font-satoshi",
  weight: "300 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Dashboard | GigPlan",
  description: "Agen AI pengatur jadwal, kapasitas, dan rekomendasi harga untuk mahasiswa freelancer.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <AuthProvider>
      <html
        lang="id"
        className={`${satoshi.variable} min-h-full scroll-smooth`}
      >
        <body className="m-0 min-h-screen bg-[#f8fafc] font-sans text-[#0f172a] antialiased">
          {children}
        </body>
      </html>
    </AuthProvider>
  );
}
