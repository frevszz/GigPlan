import type { Metadata } from "next";
import AgentRoom from "@/components/agent-room";

export const metadata: Metadata = {
  title: "Ruang Agen | GigPlan",
  description: "Ruang obrolan dan tugas proyek GigPlan.",
};

export default function AgentRoomPage() {
  return <AgentRoom />;
}
