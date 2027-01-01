import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type {
  AgentRun,
  AgentStep,
  BlockedDate,
  ChatMessage,
  ChatThread,
  ClassSchedule,
  ClientDraft,
  Job,
  JobBlock,
  PendingAction,
  Profile,
} from "@/types";
import { buildDemoDataset, type LocalUserDataset } from "@/lib/store/localSeed";
import type {
  DateRangeFilter,
  GigPlanStore,
  JobBlockFilter,
  JobFilter,
} from "@/lib/store/types";

interface LocalStoreFile {
  users: Record<string, LocalUserDataset>;
}

const STORE_PATH = path.join(os.tmpdir(), "gigplan-local-store-v1.json");

function readDb(): LocalStoreFile {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, "utf8");
      const parsed = JSON.parse(raw) as LocalStoreFile;
      if (parsed && typeof parsed.users === "object") {
        return parsed;
      }
    }
  } catch {
    // Recreate clean store if corrupted.
  }
  return { users: {} };
}

function writeDb(db: LocalStoreFile): void {
  try {
    fs.writeFileSync(STORE_PATH, JSON.stringify(db, null, 2), "utf8");
  } catch {
    // Read-only filesystem fallback stays in memory for the current request.
  }
}

function withUserData<T>(
  userId: string,
  mutator: (data: LocalUserDataset) => T,
  persist = false,
): T {
  const db = readDb();
  let createdFresh = false;
  if (!db.users[userId]) {
    db.users[userId] = buildDemoDataset(userId);
    createdFresh = true;
  }
  const result = mutator(db.users[userId]);
  if (persist || createdFresh) {
    writeDb(db);
  }
  return result;
}

export function createLocalStore(userId: string): GigPlanStore {
  return {
    mode: "local",
    userId,

    async getOrCreateProfile(): Promise<Profile> {
      return withUserData(userId, (d) => ({ ...d.profile }));
    },

    async updateProfile(patch): Promise<Profile> {
      return withUserData(
        userId,
        (d) => {
          d.profile = {
            ...d.profile,
            ...patch,
            updated_at: new Date().toISOString(),
          };
          return { ...d.profile };
        },
        true,
      );
    },

    async listClassSchedules(range?: DateRangeFilter): Promise<ClassSchedule[]> {
      return withUserData(userId, (d) =>
        d.class_schedules
          .filter((c) => {
            if (!range) return true;
            return (
              c.tanggal_mulai_semester <= range.toYmd &&
              c.tanggal_selesai_semester >= range.fromYmd
            );
          })
          .sort((a, b) => a.hari - b.hari || a.jam_mulai.localeCompare(b.jam_mulai)),
      );
    },

    async getClassSchedule(id: string): Promise<ClassSchedule | null> {
      return withUserData(
        userId,
        (d) => d.class_schedules.find((c) => c.id === id) ?? null,
      );
    },

    async createClassSchedule(input): Promise<ClassSchedule> {
      return withUserData(
        userId,
        (d) => {
          const item: ClassSchedule = {
            ...input,
            id: crypto.randomUUID(),
            user_id: userId,
            created_at: new Date().toISOString(),
          };
          d.class_schedules.push(item);
          return item;
        },
        true,
      );
    },

    async updateClassSchedule(id, patch): Promise<ClassSchedule | null> {
      return withUserData(
        userId,
        (d) => {
          const idx = d.class_schedules.findIndex((c) => c.id === id);
          if (idx === -1) return null;
          d.class_schedules[idx] = { ...d.class_schedules[idx], ...patch };
          return d.class_schedules[idx];
        },
        true,
      );
    },

    async deleteClassSchedule(id: string): Promise<boolean> {
      return withUserData(
        userId,
        (d) => {
          const before = d.class_schedules.length;
          d.class_schedules = d.class_schedules.filter((c) => c.id !== id);
          return d.class_schedules.length < before;
        },
        true,
      );
    },

    async listBlockedDates(range?: DateRangeFilter): Promise<BlockedDate[]> {
      return withUserData(userId, (d) =>
        d.blocked_dates
          .filter((b) => {
            if (!range) return true;
            return (
              b.tanggal_mulai <= range.toYmd && b.tanggal_selesai >= range.fromYmd
            );
          })
          .sort((a, b) => a.tanggal_mulai.localeCompare(b.tanggal_mulai)),
      );
    },

    async getBlockedDate(id: string): Promise<BlockedDate | null> {
      return withUserData(
        userId,
        (d) => d.blocked_dates.find((b) => b.id === id) ?? null,
      );
    },

    async createBlockedDate(input): Promise<BlockedDate> {
      return withUserData(
        userId,
        (d) => {
          const item: BlockedDate = {
            ...input,
            id: crypto.randomUUID(),
            user_id: userId,
            created_at: new Date().toISOString(),
          };
          d.blocked_dates.push(item);
          return item;
        },
        true,
      );
    },

    async updateBlockedDate(id, patch): Promise<BlockedDate | null> {
      return withUserData(
        userId,
        (d) => {
          const idx = d.blocked_dates.findIndex((b) => b.id === id);
          if (idx === -1) return null;
          d.blocked_dates[idx] = { ...d.blocked_dates[idx], ...patch };
          return d.blocked_dates[idx];
        },
        true,
      );
    },

    async deleteBlockedDate(id: string): Promise<boolean> {
      return withUserData(
        userId,
        (d) => {
          const before = d.blocked_dates.length;
          d.blocked_dates = d.blocked_dates.filter((b) => b.id !== id);
          return d.blocked_dates.length < before;
        },
        true,
      );
    },

    async listJobs(filter?: JobFilter): Promise<Job[]> {
      return withUserData(userId, (d) =>
        d.jobs
          .filter((j) => {
            if (filter?.status && j.status !== filter.status) return false;
            if (filter?.statuses && !filter.statuses.includes(j.status)) return false;
            return true;
          })
          .sort((a, b) => b.created_at.localeCompare(a.created_at)),
      );
    },

    async getJob(id: string): Promise<Job | null> {
      return withUserData(userId, (d) => d.jobs.find((j) => j.id === id) ?? null);
    },

    async createJob(input): Promise<Job> {
      return withUserData(
        userId,
        (d) => {
          const nowIso = new Date().toISOString();
          const job: Job = {
            id: crypto.randomUUID(),
            user_id: userId,
            klien: input.klien,
            kontak_klien: input.kontak_klien ?? "",
            judul: input.judul,
            status: input.status ?? "brief",
            brief_text: input.brief_text ?? "",
            brief_analysis: input.brief_analysis ?? null,
            jam_estimasi: input.jam_estimasi ?? null,
            harga_min: input.harga_min ?? null,
            harga_maks: input.harga_maks ?? null,
            harga_final: input.harga_final ?? null,
            deadline_klien: input.deadline_klien ?? null,
            deadline_disepakati: input.deadline_disepakati ?? null,
            created_at: nowIso,
            updated_at: nowIso,
          };
          d.jobs.unshift(job);
          return job;
        },
        true,
      );
    },

    async updateJob(id, patch): Promise<Job | null> {
      return withUserData(
        userId,
        (d) => {
          const idx = d.jobs.findIndex((j) => j.id === id);
          if (idx === -1) return null;
          d.jobs[idx] = {
            ...d.jobs[idx],
            ...patch,
            updated_at: new Date().toISOString(),
          };
          return d.jobs[idx];
        },
        true,
      );
    },

    async deleteJob(id: string): Promise<boolean> {
      return withUserData(
        userId,
        (d) => {
          const before = d.jobs.length;
          d.jobs = d.jobs.filter((j) => j.id !== id);
          d.job_blocks = d.job_blocks.filter((b) => b.job_id !== id);
          d.client_drafts = d.client_drafts.filter((dr) => dr.job_id !== id);
          return d.jobs.length < before;
        },
        true,
      );
    },

    async listJobBlocks(filter?: JobBlockFilter): Promise<JobBlock[]> {
      return withUserData(userId, (d) =>
        d.job_blocks
          .filter((b) => {
            if (filter?.jobId && b.job_id !== filter.jobId) return false;
            if (filter?.statuses && !filter.statuses.includes(b.status)) return false;
            if (filter?.fromIso && b.selesai < filter.fromIso) return false;
            if (filter?.toIso && b.mulai > filter.toIso) return false;
            return true;
          })
          .sort((a, b) => a.mulai.localeCompare(b.mulai)),
      );
    },

    async createJobBlocks(rows): Promise<JobBlock[]> {
      return withUserData(
        userId,
        (d) => {
          const nowIso = new Date().toISOString();
          const inserted: JobBlock[] = rows.map((r) => ({
            id: crypto.randomUUID(),
            user_id: userId,
            job_id: r.job_id,
            mulai: r.mulai,
            selesai: r.selesai,
            status: r.status,
            created_at: nowIso,
          }));
          d.job_blocks.push(...inserted);
          return inserted;
        },
        true,
      );
    },

    async countRecentAgentRuns(windowMs: number): Promise<number> {
      const cutoff = Date.now() - windowMs;
      return withUserData(
        userId,
        (d) =>
          d.agent_runs.filter((r) => Date.parse(r.dibuat_pada) >= cutoff).length,
      );
    },

    async createAgentRun(input): Promise<AgentRun> {
      return withUserData(
        userId,
        (d) => {
          const run: AgentRun = {
            id: crypto.randomUUID(),
            user_id: userId,
            job_id: input.job_id,
            input: input.input,
            status: "berjalan",
            error_message: null,
            dibuat_pada: new Date().toISOString(),
          };
          d.agent_runs.unshift(run);
          return run;
        },
        true,
      );
    },

    async getAgentRun(id: string): Promise<AgentRun | null> {
      return withUserData(
        userId,
        (d) => d.agent_runs.find((r) => r.id === id) ?? null,
      );
    },

    async listAgentRunsByJob(jobId: string): Promise<AgentRun[]> {
      return withUserData(userId, (d) =>
        d.agent_runs
          .filter((r) => r.job_id === jobId)
          .sort((a, b) => b.dibuat_pada.localeCompare(a.dibuat_pada))
          .slice(0, 15),
      );
    },

    async updateAgentRun(id, patch): Promise<AgentRun | null> {
      return withUserData(
        userId,
        (d) => {
          const idx = d.agent_runs.findIndex((r) => r.id === id);
          if (idx === -1) return null;
          d.agent_runs[idx] = { ...d.agent_runs[idx], ...patch };
          return d.agent_runs[idx];
        },
        true,
      );
    },

    async createAgentStep(input): Promise<AgentStep> {
      return withUserData(
        userId,
        (d) => {
          const step: AgentStep = {
            id: crypto.randomUUID(),
            run_id: input.run_id,
            user_id: userId,
            nomor: input.nomor,
            nama_alat: input.nama_alat,
            argumen: input.argumen,
            hasil: input.hasil,
            status: input.status,
            dibuat_pada: new Date().toISOString(),
          };
          d.agent_steps.push(step);
          return step;
        },
        true,
      );
    },

    async listAgentSteps(runId: string): Promise<AgentStep[]> {
      return withUserData(userId, (d) =>
        d.agent_steps
          .filter((s) => s.run_id === runId)
          .sort((a, b) => a.nomor - b.nomor),
      );
    },

    async listPendingActions(filter): Promise<PendingAction[]> {
      return withUserData(userId, (d) =>
        d.pending_actions
          .filter((a) => {
            if (filter?.status && a.status !== filter.status) return false;
            if (filter?.runIds && !filter.runIds.includes(a.run_id)) return false;
            if (filter?.tipeAksi && a.tipe_aksi !== filter.tipeAksi) return false;
            return true;
          })
          .sort((a, b) => b.dibuat_pada.localeCompare(a.dibuat_pada)),
      );
    },

    async getPendingAction(id: string): Promise<PendingAction | null> {
      return withUserData(
        userId,
        (d) => d.pending_actions.find((a) => a.id === id) ?? null,
      );
    },

    async createPendingAction(input): Promise<PendingAction> {
      return withUserData(
        userId,
        (d) => {
          const action: PendingAction = {
            id: crypto.randomUUID(),
            run_id: input.run_id,
            user_id: userId,
            tipe_aksi: input.tipe_aksi,
            payload: input.payload,
            pratinjau: input.pratinjau,
            status: "menunggu",
            alasan: null,
            diputuskan_pada: null,
            dibuat_pada: new Date().toISOString(),
          };
          d.pending_actions.push(action);
          return action;
        },
        true,
      );
    },

    async claimPendingAction(id, patch): Promise<PendingAction | null> {
      return withUserData(
        userId,
        (d) => {
          const idx = d.pending_actions.findIndex(
            (a) => a.id === id && a.status === "menunggu",
          );
          if (idx === -1) return null;
          d.pending_actions[idx] = {
            ...d.pending_actions[idx],
            status: patch.status,
            payload: patch.payload ?? d.pending_actions[idx].payload,
            alasan: patch.alasan !== undefined ? patch.alasan : d.pending_actions[idx].alasan,
            diputuskan_pada: patch.diputuskan_pada,
          };
          return d.pending_actions[idx];
        },
        true,
      );
    },

    async revertPendingActionToWaiting(id: string): Promise<void> {
      withUserData(
        userId,
        (d) => {
          const idx = d.pending_actions.findIndex((a) => a.id === id);
          if (idx !== -1) {
            d.pending_actions[idx].status = "menunggu";
            d.pending_actions[idx].diputuskan_pada = null;
          }
        },
        true,
      );
    },

    async listDraftsByJob(jobId: string): Promise<ClientDraft[]> {
      return withUserData(userId, (d) =>
        d.client_drafts
          .filter((dr) => dr.job_id === jobId)
          .sort((a, b) => b.dibuat_pada.localeCompare(a.dibuat_pada)),
      );
    },

    async createClientDraft(input): Promise<ClientDraft> {
      return withUserData(
        userId,
        (d) => {
          const draft: ClientDraft = {
            id: crypto.randomUUID(),
            job_id: input.job_id,
            user_id: userId,
            isi: input.isi,
            status: input.status,
            dibuat_pada: new Date().toISOString(),
          };
          d.client_drafts.unshift(draft);
          return draft;
        },
        true,
      );
    },

    async updateClientDraft(id, patch): Promise<ClientDraft | null> {
      return withUserData(
        userId,
        (d) => {
          const idx = d.client_drafts.findIndex((dr) => dr.id === id);
          if (idx === -1) return null;
          d.client_drafts[idx] = { ...d.client_drafts[idx], ...patch };
          return d.client_drafts[idx];
        },
        true,
      );
    },

    async listChatThreads(): Promise<ChatThread[]> {
      return withUserData(userId, (d) =>
        [...d.chat_threads].sort((a, b) =>
          b.updated_at.localeCompare(a.updated_at),
        ),
      );
    },

    async getChatThread(id: string): Promise<ChatThread | null> {
      return withUserData(
        userId,
        (d) => d.chat_threads.find((t) => t.id === id) ?? null,
      );
    },

    async createChatThread(input): Promise<ChatThread> {
      return withUserData(
        userId,
        (d) => {
          const nowIso = new Date().toISOString();
          const thread: ChatThread = {
            id: crypto.randomUUID(),
            user_id: userId,
            job_id: input.job_id,
            judul: input.judul,
            created_at: nowIso,
            updated_at: nowIso,
          };
          d.chat_threads.unshift(thread);
          return thread;
        },
        true,
      );
    },

    async touchChatThread(id, patch): Promise<void> {
      withUserData(
        userId,
        (d) => {
          const idx = d.chat_threads.findIndex((t) => t.id === id);
          if (idx !== -1) {
            d.chat_threads[idx] = {
              ...d.chat_threads[idx],
              ...(patch?.judul ? { judul: patch.judul } : {}),
              ...(patch?.job_id !== undefined ? { job_id: patch.job_id } : {}),
              updated_at: new Date().toISOString(),
            };
          }
        },
        true,
      );
    },

    async deleteChatThread(id: string): Promise<boolean> {
      return withUserData(
        userId,
        (d) => {
          const before = d.chat_threads.length;
          d.chat_threads = d.chat_threads.filter((t) => t.id !== id);
          d.chat_messages = d.chat_messages.filter((m) => m.thread_id !== id);
          return d.chat_threads.length < before;
        },
        true,
      );
    },

    async listChatMessages(threadId: string): Promise<ChatMessage[]> {
      return withUserData(userId, (d) =>
        d.chat_messages
          .filter((m) => m.thread_id === threadId)
          .sort((a, b) => a.created_at.localeCompare(b.created_at)),
      );
    },

    async createChatMessage(input): Promise<ChatMessage> {
      return withUserData(
        userId,
        (d) => {
          const msg: ChatMessage = {
            id: crypto.randomUUID(),
            thread_id: input.thread_id,
            user_id: userId,
            run_id: input.run_id,
            role: input.role,
            content: input.content,
            created_at: new Date().toISOString(),
          };
          d.chat_messages.push(msg);
          const tIdx = d.chat_threads.findIndex((t) => t.id === input.thread_id);
          if (tIdx !== -1) {
            d.chat_threads[tIdx].updated_at = msg.created_at;
          }
          return msg;
        },
        true,
      );
    },

    async resetDemo(): Promise<{ reset: boolean; user_id: string }> {
      const db = readDb();
      db.users[userId] = buildDemoDataset(userId);
      writeDb(db);
      return { reset: true, user_id: userId };
    },
  };
}
