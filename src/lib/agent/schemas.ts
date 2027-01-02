import { z } from "zod";

const ymdSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD");

const isoDateTimeSchema = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), "Format timestamp ISO tidak valid");

export const timeBlockSchema = z
  .object({
    mulai: isoDateTimeSchema,
    selesai: isoDateTimeSchema,
  })
  .refine(
    (b) => Date.parse(b.selesai) > Date.parse(b.mulai),
    "Waktu selesai harus lebih besar dari waktu mulai",
  );

export const jobStatusSchema = z.enum([
  "brief",
  "negosiasi",
  "dikerjakan",
  "selesai",
  "ditolak",
]);

export const submitBriefAnalysisSchema = z.object({
  // Optional because a brand-new conversation has no job yet.
  job_id: z.uuid().optional(),
  ringkasan: z.string().trim().min(5).max(2000),
  deliverables: z.array(z.string().trim().min(1).max(300)).max(30),
  asumsi: z.array(z.string().trim().min(1).max(300)).max(20),
  bagian_belum_jelas: z.array(z.string().trim().min(1).max(300)).max(20),
  pertanyaan_klarifikasi: z.array(z.string().trim().min(1).max(400)).max(15),
  kompleksitas: z.number().int().min(1).max(5),
  jam_estimasi: z.number().finite().positive().max(500),
});

export const getUserSettingsSchema = z.object({});

export const getClassScheduleSchema = z
  .object({
    tanggal_mulai: ymdSchema,
    tanggal_selesai: ymdSchema,
  })
  .refine(
    (r) => r.tanggal_selesai >= r.tanggal_mulai,
    "tanggal_selesai harus >= tanggal_mulai",
  );

export const getActiveJobsSchema = z
  .object({
    tanggal_mulai: ymdSchema,
    tanggal_selesai: ymdSchema,
  })
  .refine(
    (r) => r.tanggal_selesai >= r.tanggal_mulai,
    "tanggal_selesai harus >= tanggal_mulai",
  );

export const findFreeSlotsSchema = z.object({
  jam_estimasi: z.number().finite().positive().max(500),
  tanggal_mulai: ymdSchema.optional(),
  tanggal_batas: ymdSchema.optional(),
  cadangan_persen: z.number().finite().min(0).max(50).optional().default(20),
  tanggal_dikecualikan: z.array(ymdSchema).max(31).optional(),
  ignore_job_id: z.uuid().optional(),
});

export const checkConflictsSchema = z.object({
  blok: z.array(timeBlockSchema).min(1).max(60),
  ignore_job_id: z.uuid().optional(),
});

export const calculatePriceSchema = z.object({
  jam_estimasi: z.number().finite().positive().max(500),
  kompleksitas: z.number().int().min(1).max(5),
  revisi_termasuk: z.number().int().min(0).max(10).optional().default(2),
  kilat: z.boolean().optional().default(false),
});

const briefAnalysisSchema = submitBriefAnalysisSchema.omit({ job_id: true }).extend({
  kompleksitas: z.union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
  ]),
});

const proposeCreateJobShape = {
  job_id: z.uuid().optional(),
  klien: z.string().trim().min(1).max(200),
  kontak_klien: z.string().trim().max(60).optional().default(""),
  judul: z.string().trim().min(1).max(200),
  status: jobStatusSchema.optional().default("negosiasi"),
  brief_text: z.string().max(10000).optional(),
  jam_estimasi: z.number().finite().positive().max(500).optional(),
  harga_min: z.number().int().min(0).max(1_000_000_000).optional(),
  harga_maks: z.number().int().min(0).max(1_000_000_000).optional(),
  harga_final: z.number().int().min(0).max(1_000_000_000).optional(),
  deadline_klien: isoDateTimeSchema.optional(),
  deadline_disepakati: isoDateTimeSchema.optional(),
};

const hasValidPriceRange = (d: { harga_min?: number; harga_maks?: number }) =>
  d.harga_min === undefined ||
  d.harga_maks === undefined ||
  d.harga_maks >= d.harga_min;
const PRICE_RANGE_MESSAGE = "harga_maks harus >= harga_min";

// Fields written to the jobs table once the user approves.
export const proposeCreateJobSchema = z
  .object({ ...proposeCreateJobShape, brief_analysis: briefAnalysisSchema.optional() })
  .refine(hasValidPriceRange, PRICE_RANGE_MESSAGE);

// Arguments the agent may send. Blocks and the reply draft are bundled because a new job has no id yet.
export const proposeCreateJobToolSchema = z
  .object({
    ...proposeCreateJobShape,
    kontak_klien: z.string().trim().max(60).optional(),
    status: jobStatusSchema.optional(),
    blok_usulan: z.array(timeBlockSchema).max(60).optional(),
    draf_balasan: z.string().trim().min(5).max(4000).optional(),
  })
  .refine(hasValidPriceRange, PRICE_RANGE_MESSAGE);

export const proposeScheduleBlocksSchema = z.object({
  job_id: z.uuid(),
  blok: z.array(timeBlockSchema).min(1).max(60),
});

export const proposeClientReplySchema = z.object({
  job_id: z.uuid(),
  isi: z.string().trim().min(5).max(4000),
});

export const toolSchemas = {
  submit_brief_analysis: submitBriefAnalysisSchema,
  get_user_settings: getUserSettingsSchema,
  get_class_schedule: getClassScheduleSchema,
  get_active_jobs: getActiveJobsSchema,
  find_free_slots: findFreeSlotsSchema,
  check_conflicts: checkConflictsSchema,
  calculate_price: calculatePriceSchema,
  propose_create_job: proposeCreateJobToolSchema,
  propose_schedule_blocks: proposeScheduleBlocksSchema,
  propose_client_reply: proposeClientReplySchema,
} as const;

export type ToolName = keyof typeof toolSchemas;
