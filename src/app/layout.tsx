import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import AuthProvider from "@/components/auth-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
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
        className={`${geistSans.variable} ${geistMono.variable} min-h-full scroll-smooth`}
      >
        <body className="m-0 min-h-screen bg-[#f8fafc] font-sans text-[#0f172a] antialiased">
          {children}
        </body>
      </html>
    </AuthProvider>
  );
}
