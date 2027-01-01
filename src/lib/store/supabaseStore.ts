import type { SupabaseClient } from "@supabase/supabase-js";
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
import { resetDemoUserData } from "@/lib/demo/seedData";
import type {
  DateRangeFilter,
  GigPlanStore,
  JobBlockFilter,
  JobFilter,
} from "@/lib/store/types";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getDemoUserIds } from "@/lib/utils/env";
import { ApiError } from "@/lib/utils/http";

export function createSupabaseStore(
  supabase: SupabaseClient,
  userId: string,
): GigPlanStore {
  return {
    mode: "supabase",
    userId,

    async getOrCreateProfile(): Promise<Profile> {
      const { data: existing, error: selErr } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();
      if (selErr) throw new ApiError(500, "db_error", "Gagal membaca profil.");
      if (existing) return existing as Profile;

      const { data: created, error: insErr } = await supabase
        .from("profiles")
        .insert({ id: userId })
        .select("*")
        .single();
      if (insErr || !created) {
        throw new ApiError(500, "db_error", "Gagal membuat profil default.");
      }
      return created as Profile;
    },

    async updateProfile(patch): Promise<Profile> {
      await this.getOrCreateProfile();
      const { data, error } = await supabase
        .from("profiles")
        .update(patch)
        .eq("id", userId)
        .select("*")
        .single();
      if (error || !data) {
        throw new ApiError(500, "db_error", "Gagal memperbarui profil.");
      }
      return data as Profile;
    },

    async listClassSchedules(range?: DateRangeFilter): Promise<ClassSchedule[]> {
      let q = supabase
        .from("class_schedules")
        .select("*")
        .eq("user_id", userId)
        .order("hari", { ascending: true })
        .order("jam_mulai", { ascending: true });
      if (range) {
        q = q
          .lte("tanggal_mulai_semester", range.toYmd)
          .gte("tanggal_selesai_semester", range.fromYmd);
      }
      const { data, error } = await q;
      if (error) throw new ApiError(500, "db_error", "Gagal membaca jadwal kuliah.");
      return (data ?? []) as ClassSchedule[];
    },

    async getClassSchedule(id: string): Promise<ClassSchedule | null> {
      const { data, error } = await supabase
        .from("class_schedules")
        .select("*")
        .eq("id", id)
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new ApiError(500, "db_error", "Gagal memeriksa jadwal kuliah.");
      return (data as ClassSchedule | null) ?? null;
    },

    async createClassSchedule(input): Promise<ClassSchedule> {
      const { data, error } = await supabase
        .from("class_schedules")
        .insert({ ...input, user_id: userId })
        .select("*")
        .single();
      if (error || !data) {
        throw new ApiError(500, "db_error", "Gagal menambahkan jadwal kuliah.");
      }
      return data as ClassSchedule;
    },

    async updateClassSchedule(id, patch): Promise<ClassSchedule | null> {
      const { data, error } = await supabase
        .from("class_schedules")
        .update(patch)
        .eq("id", id)
        .eq("user_id", userId)
        .select("*")
        .maybeSingle();
      if (error) throw new ApiError(500, "db_error", "Gagal memperbarui jadwal kuliah.");
      return (data as ClassSchedule | null) ?? null;
    },

    async deleteClassSchedule(id: string): Promise<boolean> {
      const { data, error } = await supabase
        .from("class_schedules")
        .delete()
        .eq("id", id)
        .eq("user_id", userId)
        .select("id")
        .maybeSingle();
      if (error) throw new ApiError(500, "db_error", "Gagal menghapus jadwal kuliah.");
      return Boolean(data);
    },

    async listBlockedDates(range?: DateRangeFilter): Promise<BlockedDate[]> {
      let q = supabase
        .from("blocked_dates")
        .select("*")
        .eq("user_id", userId)
        .order("tanggal_mulai", { ascending: true });
      if (range) {
        q = q
          .lte("tanggal_mulai", range.toYmd)
          .gte("tanggal_selesai", range.fromYmd);
      }
      const { data, error } = await q;
      if (error) throw new ApiError(500, "db_error", "Gagal membaca tanggal ujian/libur.");
      return (data ?? []) as BlockedDate[];
    },

    async getBlockedDate(id: string): Promise<BlockedDate | null> {
      const { data, error } = await supabase
        .from("blocked_dates")
        .select("*")
        .eq("id", id)
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new ApiError(500, "db_error", "Gagal memeriksa tanggal ujian/libur.");
      return (data as BlockedDate | null) ?? null;
    },

    async createBlockedDate(input): Promise<BlockedDate> {
      const { data, error } = await supabase
        .from("blocked_dates")
        .insert({ ...input, user_id: userId })
        .select("*")
        .single();
      if (error || !data) {
        throw new ApiError(500, "db_error", "Gagal menambahkan tanggal ujian/libur.");
      }
      return data as BlockedDate;
    },

    async updateBlockedDate(id, patch): Promise<BlockedDate | null> {
      const { data, error } = await supabase
        .from("blocked_dates")
        .update(patch)
        .eq("id", id)
        .eq("user_id", userId)
        .select("*")
        .maybeSingle();
      if (error) throw new ApiError(500, "db_error", "Gagal memperbarui tanggal ujian/libur.");
      return (data as BlockedDate | null) ?? null;
    },

    async deleteBlockedDate(id: string): Promise<boolean> {
      const { data, error } = await supabase
        .from("blocked_dates")
        .delete()
        .eq("id", id)
        .eq("user_id", userId)
        .select("id")
        .maybeSingle();
      if (error) throw new ApiError(500, "db_error", "Gagal menghapus tanggal ujian/libur.");
      return Boolean(data);
    },

    async listJobs(filter?: JobFilter): Promise<Job[]> {
      let q = supabase
        .from("jobs")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (filter?.status) q = q.eq("status", filter.status);
      if (filter?.statuses) q = q.in("status", filter.statuses);
      const { data, error } = await q;
      if (error) throw new ApiError(500, "db_error", "Gagal membaca daftar job.");
      return (data ?? []) as Job[];
    },

    async getJob(id: string): Promise<Job | null> {
      const { data, error } = await supabase
        .from("jobs")
        .select("*")
        .eq("id", id)
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new ApiError(500, "db_error", "Gagal membaca detail job.");
      return (data as Job | null) ?? null;
    },

    async createJob(input): Promise<Job> {
      const { data, error } = await supabase
        .from("jobs")
        .insert({ ...input, user_id: userId })
        .select("*")
        .single();
      if (error || !data) throw new ApiError(500, "db_error", "Gagal membuat job.");
      return data as Job;
    },

    async updateJob(id, patch): Promise<Job | null> {
      const { data, error } = await supabase
        .from("jobs")
        .update(patch)
        .eq("id", id)
        .eq("user_id", userId)
        .select("*")
        .maybeSingle();
      if (error) throw new ApiError(500, "db_error", "Gagal memperbarui job.");
      return (data as Job | null) ?? null;
    },

    async deleteJob(id: string): Promise<boolean> {
      const { data, error } = await supabase
        .from("jobs")
        .delete()
        .eq("id", id)
        .eq("user_id", userId)
        .select("id")
        .maybeSingle();
      if (error) throw new ApiError(500, "db_error", "Gagal menghapus job.");
      return Boolean(data);
    },

    async listJobBlocks(filter?: JobBlockFilter): Promise<JobBlock[]> {
      let q = supabase
        .from("job_blocks")
        .select("*")
        .eq("user_id", userId)
        .order("mulai", { ascending: true });
      if (filter?.jobId) q = q.eq("job_id", filter.jobId);
      if (filter?.statuses) q = q.in("status", filter.statuses);
      if (filter?.fromIso) q = q.gte("selesai", filter.fromIso);
      if (filter?.toIso) q = q.lte("mulai", filter.toIso);
      const { data, error } = await q;
      if (error) throw new ApiError(500, "db_error", "Gagal membaca blok kerja.");
      return (data ?? []) as JobBlock[];
    },

    async createJobBlocks(rows): Promise<JobBlock[]> {
      const { data, error } = await supabase
        .from("job_blocks")
        .insert(rows.map((r) => ({ ...r, user_id: userId })))
        .select("*");
      if (error || !data) {
        throw new ApiError(500, "db_error", "Gagal menyimpan blok kerja.");
      }
      return data as JobBlock[];
    },

    async countRecentAgentRuns(windowMs: number): Promise<number> {
      const sinceIso = new Date(Date.now() - windowMs).toISOString();
      const { count, error } = await supabase
        .from("agent_runs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .gte("dibuat_pada", sinceIso);
      if (error) throw new ApiError(500, "db_error", "Gagal memeriksa rate limit agen.");
      return count ?? 0;
    },

    async createAgentRun(input): Promise<AgentRun> {
      const { data, error } = await supabase
        .from("agent_runs")
        .insert({
          user_id: userId,
          job_id: input.job_id,
          input: input.input,
          status: "berjalan",
        })
        .select("*")
        .single();
      if (error || !data) {
        throw new ApiError(500, "db_error", "Gagal membuat agent_run.");
      }
      return data as AgentRun;
    },

    async getAgentRun(id: string): Promise<AgentRun | null> {
      const { data, error } = await supabase
        .from("agent_runs")
        .select("*")
        .eq("id", id)
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new ApiError(500, "db_error", "Gagal membaca agent_run.");
      return (data as AgentRun | null) ?? null;
    },

    async listAgentRunsByJob(jobId: string): Promise<AgentRun[]> {
      const { data, error } = await supabase
        .from("agent_runs")
        .select("*")
        .eq("job_id", jobId)
        .eq("user_id", userId)
        .order("dibuat_pada", { ascending: false })
        .limit(15);
      if (error) throw new ApiError(500, "db_error", "Gagal membaca riwayat agen job.");
      return (data ?? []) as AgentRun[];
    },

    async updateAgentRun(id, patch): Promise<AgentRun | null> {
      const { data, error } = await supabase
        .from("agent_runs")
        .update(patch)
        .eq("id", id)
        .eq("user_id", userId)
        .select("*")
        .maybeSingle();
      if (error) throw new ApiError(500, "db_error", "Gagal memperbarui agent_run.");
      return (data as AgentRun | null) ?? null;
    },

    async createAgentStep(input): Promise<AgentStep> {
      const { data, error } = await supabase
        .from("agent_steps")
        .insert({ ...input, user_id: userId })
        .select("*")
        .single();
      if (error || !data) {
        throw new ApiError(500, "db_error", "Gagal mencatat langkah agen.");
      }
      return data as AgentStep;
    },

    async listAgentSteps(runId: string): Promise<AgentStep[]> {
      const { data, error } = await supabase
        .from("agent_steps")
        .select("*")
        .eq("run_id", runId)
        .eq("user_id", userId)
        .order("nomor", { ascending: true });
      if (error) throw new ApiError(500, "db_error", "Gagal membaca langkah agen.");
      return (data ?? []) as AgentStep[];
    },

    async listPendingActions(filter): Promise<PendingAction[]> {
      let q = supabase
        .from("pending_actions")
        .select("*")
        .eq("user_id", userId)
        .order("dibuat_pada", { ascending: false });
      if (filter?.status) q = q.eq("status", filter.status);
      if (filter?.runIds) q = q.in("run_id", filter.runIds);
      if (filter?.tipeAksi) q = q.eq("tipe_aksi", filter.tipeAksi);
      const { data, error } = await q;
      if (error) throw new ApiError(500, "db_error", "Gagal membaca daftar usulan.");
      return (data ?? []) as PendingAction[];
    },

    async getPendingAction(id: string): Promise<PendingAction | null> {
      const { data, error } = await supabase
        .from("pending_actions")
        .select("*")
        .eq("id", id)
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new ApiError(500, "db_error", "Gagal membaca usulan persetujuan.");
      return (data as PendingAction | null) ?? null;
    },

    async createPendingAction(input): Promise<PendingAction> {
      const { data, error } = await supabase
        .from("pending_actions")
        .insert({ ...input, user_id: userId, status: "menunggu" })
        .select("*")
        .single();
      if (error || !data) {
        throw new ApiError(500, "db_error", "Gagal menyimpan usulan persetujuan.");
      }
      return data as PendingAction;
    },

    async claimPendingAction(id, patch): Promise<PendingAction | null> {
      const { data, error } = await supabase
        .from("pending_actions")
        .update(patch)
        .eq("id", id)
        .eq("user_id", userId)
        .eq("status", "menunggu")
        .select("*")
        .maybeSingle();
      if (error) throw new ApiError(500, "db_error", "Gagal memproses status usulan.");
      return (data as PendingAction | null) ?? null;
    },

    async revertPendingActionToWaiting(id: string): Promise<void> {
      await supabase
        .from("pending_actions")
        .update({ status: "menunggu", diputuskan_pada: null })
        .eq("id", id)
        .eq("user_id", userId);
    },

    async listDraftsByJob(jobId: string): Promise<ClientDraft[]> {
      const { data, error } = await supabase
        .from("client_drafts")
        .select("*")
        .eq("job_id", jobId)
        .eq("user_id", userId)
        .order("dibuat_pada", { ascending: false });
      if (error) throw new ApiError(500, "db_error", "Gagal membaca draf balasan.");
      return (data ?? []) as ClientDraft[];
    },

    async createClientDraft(input): Promise<ClientDraft> {
      const { data, error } = await supabase
        .from("client_drafts")
        .insert({ ...input, user_id: userId })
        .select("*")
        .single();
      if (error || !data) {
        throw new ApiError(500, "db_error", "Gagal menyimpan draf balasan.");
      }
      return data as ClientDraft;
    },

    async updateClientDraft(id, patch): Promise<ClientDraft | null> {
      const { data, error } = await supabase
        .from("client_drafts")
        .update(patch)
        .eq("id", id)
        .eq("user_id", userId)
        .select("*")
        .maybeSingle();
      if (error) throw new ApiError(500, "db_error", "Gagal memperbarui draf balasan.");
      return (data as ClientDraft | null) ?? null;
    },

    async listChatThreads(): Promise<ChatThread[]> {
      const { data, error } = await supabase
        .from("chat_threads")
        .select("*")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false });
      if (error) throw new ApiError(500, "db_error", "Gagal membaca riwayat chat.");
      return (data ?? []) as ChatThread[];
    },

    async getChatThread(id: string): Promise<ChatThread | null> {
      const { data, error } = await supabase
        .from("chat_threads")
        .select("*")
        .eq("id", id)
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new ApiError(500, "db_error", "Gagal membaca ruang obrolan.");
      return (data as ChatThread | null) ?? null;
    },

    async createChatThread(input): Promise<ChatThread> {
      const { data, error } = await supabase
        .from("chat_threads")
        .insert({ ...input, user_id: userId })
        .select("*")
        .single();
      if (error || !data) {
        throw new ApiError(500, "db_error", "Gagal membuat ruang obrolan.");
      }
      return data as ChatThread;
    },

    async touchChatThread(id, patch): Promise<void> {
      await supabase
        .from("chat_threads")
        .update({
          ...(patch?.judul ? { judul: patch.judul } : {}),
          ...(patch?.job_id !== undefined ? { job_id: patch.job_id } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("user_id", userId);
    },

    async deleteChatThread(id: string): Promise<boolean> {
      const { data, error } = await supabase
        .from("chat_threads")
        .delete()
        .eq("id", id)
        .eq("user_id", userId)
        .select("id")
        .maybeSingle();
      if (error) throw new ApiError(500, "db_error", "Gagal menghapus riwayat chat.");
      return Boolean(data);
    },

    async listChatMessages(threadId: string): Promise<ChatMessage[]> {
      const { data, error } = await supabase
        .from("chat_messages")
        .select("*")
        .eq("thread_id", threadId)
        .eq("user_id", userId)
        .order("created_at", { ascending: true });
      if (error) throw new ApiError(500, "db_error", "Gagal membaca pesan obrolan.");
      return (data ?? []) as ChatMessage[];
    },

    async createChatMessage(input): Promise<ChatMessage> {
      const { data, error } = await supabase
        .from("chat_messages")
        .insert({ ...input, user_id: userId })
        .select("*")
        .single();
      if (error || !data) {
        throw new ApiError(500, "db_error", "Gagal menyimpan pesan obrolan.");
      }
      await this.touchChatThread(input.thread_id);
      return data as ChatMessage;
    },

    async resetDemo(): Promise<{ reset: boolean; user_id: string }> {
      const allowedDemoIds = getDemoUserIds();
      if (!allowedDemoIds.includes(userId)) {
        throw new ApiError(
          403,
          "forbidden_demo_reset",
          "Reset data hanya diizinkan untuk akun demo terdaftar di DEMO_USER_IDS.",
        );
      }
      const admin = createAdminSupabaseClient();
      const res = await resetDemoUserData(admin, userId);
      return { reset: res.reset, user_id: res.user_id };
    },
  };
}
