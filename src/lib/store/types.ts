import type {
  AgentRun,
  AgentRunStatus,
  AgentStep,
  AgentStepStatus,
  BlockedDate,
  ChatMessage,
  ChatRole,
  ChatThread,
  ClassSchedule,
  ClientDraft,
  ClientDraftStatus,
  Job,
  JobBlock,
  JobBlockStatus,
  JobStatus,
  PendingAction,
  PendingActionStatus,
  PendingActionType,
  Profile,
} from "@/types";

export interface DateRangeFilter {
  fromYmd: string;
  toYmd: string;
}

export interface JobFilter {
  status?: JobStatus;
  statuses?: JobStatus[];
}

export interface JobBlockFilter {
  jobId?: string;
  statuses?: JobBlockStatus[];
  fromIso?: string;
  toIso?: string;
}

export interface GigPlanStore {
  readonly mode: "supabase" | "local";
  readonly userId: string;

  getOrCreateProfile(): Promise<Profile>;
  updateProfile(patch: Partial<Omit<Profile, "id" | "created_at" | "updated_at">>): Promise<Profile>;

  listClassSchedules(range?: DateRangeFilter): Promise<ClassSchedule[]>;
  getClassSchedule(id: string): Promise<ClassSchedule | null>;
  createClassSchedule(
    input: Omit<ClassSchedule, "id" | "user_id" | "created_at">,
  ): Promise<ClassSchedule>;
  updateClassSchedule(
    id: string,
    patch: Partial<Omit<ClassSchedule, "id" | "user_id" | "created_at">>,
  ): Promise<ClassSchedule | null>;
  deleteClassSchedule(id: string): Promise<boolean>;

  listBlockedDates(range?: DateRangeFilter): Promise<BlockedDate[]>;
  getBlockedDate(id: string): Promise<BlockedDate | null>;
  createBlockedDate(
    input: Omit<BlockedDate, "id" | "user_id" | "created_at">,
  ): Promise<BlockedDate>;
  updateBlockedDate(
    id: string,
    patch: Partial<Omit<BlockedDate, "id" | "user_id" | "created_at">>,
  ): Promise<BlockedDate | null>;
  deleteBlockedDate(id: string): Promise<boolean>;

  listJobs(filter?: JobFilter): Promise<Job[]>;
  getJob(id: string): Promise<Job | null>;
  createJob(
    input: Partial<Omit<Job, "id" | "user_id" | "created_at" | "updated_at">> & {
      klien: string;
      judul: string;
    },
  ): Promise<Job>;
  updateJob(
    id: string,
    patch: Partial<Omit<Job, "id" | "user_id" | "created_at" | "updated_at">>,
  ): Promise<Job | null>;
  deleteJob(id: string): Promise<boolean>;

  listJobBlocks(filter?: JobBlockFilter): Promise<JobBlock[]>;
  createJobBlocks(
    rows: Array<{ job_id: string; mulai: string; selesai: string; status: JobBlockStatus }>,
  ): Promise<JobBlock[]>;

  countRecentAgentRuns(windowMs: number): Promise<number>;
  createAgentRun(input: { job_id: string | null; input: string }): Promise<AgentRun>;
  getAgentRun(id: string): Promise<AgentRun | null>;
  listAgentRunsByJob(jobId: string): Promise<AgentRun[]>;
  updateAgentRun(
    id: string,
    patch: { status?: AgentRunStatus; error_message?: string | null; job_id?: string | null },
  ): Promise<AgentRun | null>;

  createAgentStep(input: {
    run_id: string;
    nomor: number;
    nama_alat: string;
    argumen: Record<string, unknown>;
    hasil: Record<string, unknown> | null;
    status: AgentStepStatus;
  }): Promise<AgentStep>;
  listAgentSteps(runId: string): Promise<AgentStep[]>;

  listPendingActions(filter?: {
    status?: PendingActionStatus;
    runIds?: string[];
    tipeAksi?: PendingActionType;
  }): Promise<PendingAction[]>;
  getPendingAction(id: string): Promise<PendingAction | null>;
  createPendingAction(input: {
    run_id: string;
    tipe_aksi: PendingActionType;
    payload: Record<string, unknown>;
    pratinjau: Record<string, unknown>;
  }): Promise<PendingAction>;
  claimPendingAction(
    id: string,
    patch: {
      status: PendingActionStatus;
      payload?: Record<string, unknown>;
      alasan?: string | null;
      diputuskan_pada: string;
    },
  ): Promise<PendingAction | null>;
  revertPendingActionToWaiting(id: string): Promise<void>;

  listDraftsByJob(jobId: string): Promise<ClientDraft[]>;
  createClientDraft(input: {
    job_id: string;
    isi: string;
    status: ClientDraftStatus;
  }): Promise<ClientDraft>;
  updateClientDraft(
    id: string,
    patch: { isi?: string; status?: ClientDraftStatus },
  ): Promise<ClientDraft | null>;

  listChatThreads(): Promise<ChatThread[]>;
  getChatThread(id: string): Promise<ChatThread | null>;
  createChatThread(input: { job_id: string | null; judul: string }): Promise<ChatThread>;
  touchChatThread(id: string, patch?: { judul?: string; job_id?: string | null }): Promise<void>;
  deleteChatThread(id: string): Promise<boolean>;

  listChatMessages(threadId: string): Promise<ChatMessage[]>;
  createChatMessage(input: {
    thread_id: string;
    run_id: string | null;
    role: ChatRole;
    content: string;
  }): Promise<ChatMessage>;

  resetDemo(): Promise<{ reset: boolean; user_id: string }>;
}
