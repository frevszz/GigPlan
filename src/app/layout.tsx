import type { Metadata, Viewport } from "next";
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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // Lets the chat composer stay above the on-screen keyboard where the browser supports it.
  interactiveWidget: "resizes-content",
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
