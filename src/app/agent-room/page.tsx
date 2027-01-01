import { Suspense } from "react";
import type { Metadata } from "next";
import AgentRoom from "@/components/agent-room";

export const metadata: Metadata = {
  title: "Ruang Agen | GigPlan",
  description: "Ruang obrolan agen AI, kartu persetujuan, dan log aktivitas GigPlan.",
};

export default function AgentRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f8fafc] text-sm text-[#64748b]">
          Memuat Ruang Agen...
        </div>
      }
    >
      <AgentRoom />
    </Suspense>
  );
}
