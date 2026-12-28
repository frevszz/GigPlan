import type { Metadata } from "next";
import CloudBackground from "@/components/cloud-background";
import JobBoard from "@/components/job-board";
import Navbar from "@/components/navbar";

export const metadata: Metadata = {
  title: "Papan Job | GigPlan",
  description: "Daftar job aktif dan selesai di GigPlan.",
};

export default function JobsPage() {
  return (
    <>
      <Navbar activePage="jobs" />
      <div className="relative isolate min-h-[calc(100vh-65px)] overflow-hidden">
        <CloudBackground />
        <JobBoard />
      </div>
    </>
  );
}
