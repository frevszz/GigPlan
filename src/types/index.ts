export type JobStatus =
  | "brief"
  | "negosiasi"
  | "dikerjakan"
  | "selesai"
  | "ditolak";

export type BlockedDateType = "uts" | "uas" | "libur" | "lainnya";

export type JobBlockStatus = "usulan" | "aktif" | "dibatalkan";

export type AgentRunStatus =
  | "berjalan"
  | "menunggu_persetujuan"
  | "selesai"
  | "gagal";

export type AgentStepStatus = "berhasil" | "gagal";

export type PendingActionType =
  | "create_job"
  | "update_job"
  | "schedule_blocks"
  | "client_reply";

export type PendingActionStatus =
  | "menunggu"
  | "disetujui"
  | "ditolak"
  | "diubah";

export type ClientDraftStatus = "draf" | "disetujui" | "terkirim_simulasi";

export type ChatRole = "user" | "assistant";

export interface BriefAnalysis {
  ringkasan: string;
  deliverables: string[];
  asumsi: string[];
  bagian_belum_jelas: string[];
  pertanyaan_klarifikasi: string[];
  kompleksitas: 1 | 2 | 3 | 4 | 5;
  jam_estimasi: number;
}

export interface Profile {
  id: string;
  nama: string;
  tarif_per_jam: number;
  jam_kerja_mulai: string;
  jam_kerja_selesai: string;
  max_jam_per_hari: number;
  jeda_menit: number;
  persen_kilat: number;
  zona_waktu: string;
  created_at: string;
  updated_at: string;
}

export interface ClassSchedule {
  id: string;
  user_id: string;
  mata_kuliah: string;
  hari: number; // 0 = Minggu .. 6 = Sabtu
  jam_mulai: string;
  jam_selesai: string;
  tanggal_mulai_semester: string;
  tanggal_selesai_semester: string;
  created_at: string;
}

export interface BlockedDate {
  id: string;
  user_id: string;
  judul: string;
  tipe: BlockedDateType;
  tanggal_mulai: string;
  tanggal_selesai: string;
  faktor_kapasitas: number;
  created_at: string;
}

export interface Job {
  id: string;
  user_id: string;
  klien: string;
  kontak_klien: string;
  judul: string;
  status: JobStatus;
  brief_text: string;
  brief_analysis: BriefAnalysis | null;
  jam_estimasi: number | null;
  harga_min: number | null;
  harga_maks: number | null;
  harga_final: number | null;
  deadline_klien: string | null;
  deadline_disepakati: string | null;
  created_at: string;
  updated_at: string;
}

export interface JobBlock {
  id: string;
  user_id: string;
  job_id: string;
  mulai: string;
  selesai: string;
  status: JobBlockStatus;
  created_at: string;
}

export interface AgentRun {
  id: string;
  user_id: string;
  job_id: string | null;
  input: string;
  status: AgentRunStatus;
  error_message: string | null;
  dibuat_pada: string;
}

export interface AgentStep {
  id: string;
  run_id: string;
  user_id: string;
  nomor: number;
  nama_alat: string;
  argumen: Record<string, unknown>;
  hasil: Record<string, unknown> | null;
  status: AgentStepStatus;
  dibuat_pada: string;
}

export interface PendingAction {
  id: string;
  run_id: string;
  user_id: string;
  tipe_aksi: PendingActionType;
  payload: Record<string, unknown>;
  pratinjau: Record<string, unknown>;
  status: PendingActionStatus;
  alasan: string | null;
  diputuskan_pada: string | null;
  dibuat_pada: string;
}

export interface ClientDraft {
  id: string;
  job_id: string;
  user_id: string;
  isi: string;
  status: ClientDraftStatus;
  dibuat_pada: string;
}

export interface ChatThread {
  id: string;
  user_id: string;
  job_id: string | null;
  judul: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  thread_id: string;
  user_id: string;
  run_id: string | null;
  role: ChatRole;
  content: string;
  created_at: string;
}

export interface TimeInterval {
  mulai: string;
  selesai: string;
}

export interface CalendarEventItem {
  id: string;
  judul: string;
  jenis: "kuliah" | "ujian" | "libur" | "job" | "usulan";
  mulai: string;
  selesai: string;
  allDay?: boolean;
  meta?: Record<string, unknown>;
}

export interface PriceEstimateResult {
  jam_estimasi: number;
  tarif_per_jam: number;
  kompleksitas: 1 | 2 | 3 | 4 | 5;
  faktor_kompleksitas: number;
  revisi_termasuk: number;
  harga_dasar: number;
  harga_min: number;
  harga_maks: number;
  biaya_kilat_aktif: boolean;
  persen_kilat: number;
  harga_kilat: number | null;
  asumsi: string[];
}

export interface ConflictItem {
  jenis: "kuliah" | "ujian_atau_libur" | "job_lain" | "jeda";
  sumber_id: string;
  judul: string;
  mulai: string;
  selesai: string;
  blok_usulan: TimeInterval;
}

export interface FreeSlotsResult {
  jam_diminta: number;
  jam_dengan_cadangan: number;
  cadangan_persen: number;
  jam_teralokasi: number;
  terpenuhi: boolean;
  blok_usulan: TimeInterval[];
  tanggal_selesai_tercepat: string | null;
  hari_terpakai: number;
}

export interface DeadlineAlternative {
  opsi: "geser_deadline" | "biaya_kilat" | "tolak";
  judul: string;
  alasan: string;
  deadline_usulan?: string;
  harga_usulan?: number;
}

export interface DeadlineEvaluation {
  muat: boolean;
  deadline_klien: string;
  tanggal_selesai_tercepat: string | null;
  selisih_jam: number;
  alternatif: DeadlineAlternative[];
}

export interface DayCapacitySummary {
  date_ymd: string;
  label: string;
  day_number: number;
  detail: string;
  booked_hours: number;
  capacity_hours: number;
  type: "exam" | "booked" | "available";
}

export interface DashboardSummary {
  mode: "supabase" | "local";
  profile: Profile;
  week_range: string;
  total_booked_hours: number;
  total_capacity_hours: number;
  capacity_note: string;
  days: DayCapacitySummary[];
  pending_actions: Array<PendingAction & { job_judul?: string }>;
  active_jobs: Array<
    Job & {
      has_conflict: boolean;
      conflict_label?: string;
      next_block?: JobBlock | null;
    }
  >;
}

export interface IntegrationStatus {
  supabase: "configured" | "local_fallback";
  clerk: "configured" | "demo_bypass";
  gemini: "configured" | "local_agent_fallback";
  storage_mode: "supabase" | "local";
}

export interface FieldError {
  field: string;
  message: string;
  code: string;
}

export interface ApiSuccess<T> {
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: FieldError[];
    conflicts?: ConflictItem[];
  };
}
