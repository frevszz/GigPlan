import type { Metadata } from "next";
import CloudBackground from "@/components/cloud-background";
import Navbar from "@/components/navbar";
import SettingsView from "@/components/settings-view";

export const metadata: Metadata = {
  title: "Pengaturan | GigPlan",
  description: "Pengaturan tarif, jam kerja, jadwal kuliah, blok ujian, dan reset demo GigPlan.",
};

export default function SettingsPage() {
  return (
    <>
      <Navbar activePage="settings" mobileProfile={false} />
      <div className="relative isolate min-h-[calc(100vh-65px)] overflow-hidden">
        <CloudBackground />
        <SettingsView />
      </div>
    </>
  );
}
