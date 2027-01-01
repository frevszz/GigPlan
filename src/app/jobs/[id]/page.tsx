import type { Metadata } from "next";
import CloudBackground from "@/components/cloud-background";
import JobDetail from "@/components/job-detail";
import Navbar from "@/components/navbar";

export const metadata: Metadata = {
  title: "Detail Job | GigPlan",
  description: "Detail brief, harga, deadline, dan kontak klien pekerjaan di GigPlan.",
};

export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <>
      <Navbar activePage="jobs" mobileProfile={false} />
      <div className="relative isolate min-h-[calc(100vh-65px)] overflow-hidden">
        <CloudBackground />
        <JobDetail jobId={id} />
      </div>
    </>
  );
}
