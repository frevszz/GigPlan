"use client";

import { useState, type FormEvent } from "react";
import { Menu } from "lucide-react";
import Button from "@/components/ui/button";
import CloudBackground from "@/components/cloud-background";
import Navbar from "@/components/navbar";

type Message = {
  role: "you" | "agent";
  text: string;
};

const suggestions = [
  "Buat job baru",
  "Lanjutkan Kopi Senja",
  "Lanjutkan CV Sinar Abadi",
];

export default function AgentRoom() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const [deletedProjects, setDeletedProjects] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);

  function startNewChat() {
    setSelectedProject(null);
    setMessage("");
    setMessages([]);
  }

  function selectProject(project: string) {
    setSelectedProject(project);
    setMessages([
      {
        role: "agent",
        text: `Ruang obrolan untuk ${project}. Tulis pesan untuk melanjutkan.`,
      },
    ]);
  }

  function deleteProject(project: string) {
    if (
      !window.confirm(
        `Hapus riwayat chat "${project}"? Job di Papan Job tidak ikut terhapus.`,
      )
    ) {
      return;
    }

    setDeletedProjects((currentProjects) => [...currentProjects, project]);
    if (selectedProject === project) startNewChat();
  }

  function sendMessage(text: string) {
    const trimmedMessage = text.trim();
    if (!trimmedMessage) return;

    setMessages((currentMessages) => [
      ...currentMessages,
      { role: "you", text: trimmedMessage },
      {
        role: "agent",
        text: "Pesan tampil di pratinjau ini. Chat belum tersambung ke backend.",
      },
    ]);
    setMessage("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    sendMessage(message);
  }

  return (
    <div className="relative flex min-h-screen bg-[#f8fafc]">
      <Navbar
        variant="sidebar"
        activePage="agent-room"
        sidebarOpen={sidebarOpen}
        selectedProject={selectedProject}
        deletedProjects={deletedProjects}
        onNewChat={startNewChat}
        onSelectProject={selectProject}
        onDeleteProject={deleteProject}
      />

      <main className="flex min-h-screen min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-[10px] bg-[#f8fafc] px-5">
          <Button
            className="size-11 rounded-lg"
            onClick={() => setSidebarOpen((isOpen) => !isOpen)}
            variant="outline"
            aria-label={sidebarOpen ? "Tutup navigasi" : "Buka navigasi"}
            aria-expanded={sidebarOpen}
          >
            <Menu size={19} aria-hidden="true" />
          </Button>
          <span className="text-sm font-semibold text-[#0f172a]">
            {selectedProject ?? "Chat baru"}
          </span>
        </header>

        <section className="relative isolate flex min-h-[calc(100vh-64px)] flex-1 flex-col overflow-hidden">
          <CloudBackground />

          {messages.length === 0 ? (
            <div className="mx-auto max-w-[600px] px-5 pt-[27px] text-center">
              <h1 className="m-0 text-[34px] leading-[1.25] font-bold tracking-[-1.2px] text-[#0f172a] max-[760px]:text-[28px]">
                Selamat datang Rani, apakah ada proyek freelance baru?
              </h1>
              <p className="mt-[13px] mb-0 text-sm leading-[1.6] text-[#475569]">
                Tempel brief klien di bawah, atau pilih job di sidebar kiri untuk
                melanjutkan.
              </p>
            </div>
          ) : (
            <div
              className="mx-auto flex w-full max-w-[812px] flex-1 flex-col gap-3 overflow-y-auto px-5 pt-7 pb-6"
              aria-live="polite"
            >
              {messages.map(({ role, text }, index) => (
                <p
                  className={`m-0 max-w-[85%] rounded-xl px-4 py-3 text-sm leading-6 ${
                    role === "you"
                      ? "ml-auto bg-[#4f46e5] text-white"
                      : "mr-auto border border-[#dbe4ef] bg-white text-[#475569]"
                  }`}
                  key={`${role}-${index}`}
                >
                  {text}
                </p>
              ))}
            </div>
          )}

          <div className="mt-auto w-full px-5 pt-5 pb-[22px]">
            <form
              className="mx-auto max-w-[812px] rounded-xl border border-[#dbe4ef] bg-white px-3 pt-[13px] pb-[10px]"
              onSubmit={handleSubmit}
              id="composer"
            >
              <label
                className="mb-[7px] block text-xs font-semibold text-[#475569]"
                htmlFor="agent-message"
              >
                Tulis pesan
              </label>
              <div className="flex items-end gap-[10px]">
                <textarea
                  className="min-h-[68px] flex-1 resize-y rounded-lg border border-[#64748b] bg-white px-3 py-[11px] text-sm text-[#0f172a] outline-none placeholder:text-[#737373] focus:border-[#4f46e5] focus:ring-2 focus:ring-[#c7d2fe]"
                  id="agent-message"
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Tempel brief klien, atau tulis pesan..."
                  rows={2}
                  value={message}
                />
                <Button
                  className="h-11 shrink-0 rounded-lg px-[18px] text-sm"
                  type="submit"
                  variant="primary"
                >
                  Kirim
                </Button>
              </div>
              <p className="mt-[7px] mb-0 text-xs leading-5 text-[#475569]">
                Agen hanya mengusulkan. Job dan blok kalender baru disimpan
                setelah kamu menekan Setuju.
              </p>
            </form>

            {messages.length === 0 && (
              <div className="mx-auto mt-[11px] flex max-w-[812px] flex-wrap gap-2">
                {suggestions.map((suggestion) => (
                  <Button
                    className="rounded-lg px-[12px] py-[11px] text-xs"
                    key={suggestion}
                    onClick={() => sendMessage(suggestion)}
                    variant="card"
                  >
                    {suggestion}
                  </Button>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
