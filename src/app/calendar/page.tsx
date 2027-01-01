import type { Metadata } from "next";
import CalendarView from "@/components/calendar-view";
import CloudBackground from "@/components/cloud-background";
import Navbar from "@/components/navbar";

export const metadata: Metadata = {
  title: "Kalender | GigPlan",
  description: "Kalender jadwal kuliah, masa ujian, blok kerja aktif, dan usulan agen GigPlan.",
};

export default function CalendarPage() {
  return (
    <>
      <Navbar activePage="calendar" mobileProfile={false} />
      <div className="relative isolate min-h-[calc(100vh-65px)] overflow-hidden">
        <CloudBackground />
        <CalendarView />
      </div>
    </>
  );
}
