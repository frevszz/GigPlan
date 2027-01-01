import { z } from "zod";
import { jobStatusSchema } from "@/lib/agent/schemas";

const hmSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Format jam harus HH:mm");

const ymdSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD");

const isoDateTimeSchema = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), "Format timestamp ISO tidak valid");

export const updateProfileSchema = z
  .object({
    nama: z.string().trim().min(1).max(120).optional(),
    tarif_per_jam: z.number().int().positive().max(100_000_000).optional(),
    jam_kerja_mulai: hmSchema.optional(),
    jam_kerja_selesai: hmSchema.optional(),
    max_jam_per_hari: z.number().finite().gt(0).max(16).optional(),
    jeda_menit: z.number().int().min(0).max(240).optional(),
    persen_kilat: z.number().int().min(0).max(200).optional(),
    zona_waktu: z.string().trim().min(1).max(64).optional(),
  })
  .refine(
    (d) =>
      !d.jam_kerja_mulai ||
      !d.jam_kerja_selesai ||
      d.jam_kerja_selesai > d.jam_kerja_mulai,
    {
      message: "jam_kerja_selesai harus lebih besar dari jam_kerja_mulai",
      path: ["jam_kerja_selesai"],
    },
  );

const baseClassScheduleSchema = z.object({
  mata_kuliah: z.string().trim().min(1).max(150),
  hari: z.number().int().min(0).max(6),
  jam_mulai: hmSchema,
  jam_selesai: hmSchema,
  tanggal_mulai_semester: ymdSchema,
  tanggal_selesai_semester: ymdSchema,
});

export const createClassScheduleSchema = baseClassScheduleSchema
  .refine((d) => d.jam_selesai > d.jam_mulai, {
    message: "jam_selesai harus lebih besar dari jam_mulai",
    path: ["jam_selesai"],
  })
  .refine((d) => d.tanggal_selesai_semester >= d.tanggal_mulai_semester, {
    message: "tanggal_selesai_semester harus >= tanggal_mulai_semester",
    path: ["tanggal_selesai_semester"],
  });

export const updateClassScheduleSchema = baseClassScheduleSchema
  .partial()
  .refine(
    (d) => !d.jam_mulai || !d.jam_selesai || d.jam_selesai > d.jam_mulai,
    {
      message: "jam_selesai harus lebih besar dari jam_mulai",
      path: ["jam_selesai"],
    },
  )
  .refine(
    (d) =>
      !d.tanggal_mulai_semester ||
      !d.tanggal_selesai_semester ||
      d.tanggal_selesai_semester >= d.tanggal_mulai_semester,
    {
      message: "tanggal_selesai_semester harus >= tanggal_mulai_semester",
      path: ["tanggal_selesai_semester"],
    },
  );

const baseBlockedDateSchema = z.object({
  judul: z.string().trim().min(1).max(150),
  tipe: z.enum(["uts", "uas", "libur", "lainnya"]),
  tanggal_mulai: ymdSchema,
  tanggal_selesai: ymdSchema,
  faktor_kapasitas: z.number().finite().min(0).max(1).default(0.3),
});

export const createBlockedDateSchema = baseBlockedDateSchema.refine(
  (d) => d.tanggal_selesai >= d.tanggal_mulai,
  {
    message: "tanggal_selesai harus >= tanggal_mulai",
    path: ["tanggal_selesai"],
  },
);

export const updateBlockedDateSchema = baseBlockedDateSchema
  .partial()
  .refine(
    (d) =>
      !d.tanggal_mulai ||
      !d.tanggal_selesai ||
      d.tanggal_selesai >= d.tanggal_mulai,
    {
      message: "tanggal_selesai harus >= tanggal_mulai",
      path: ["tanggal_selesai"],
    },
  );

const baseJobSchema = z.object({
  klien: z.string().trim().min(1).max(200),
  kontak_klien: z.string().trim().max(60).optional().default(""),
  judul: z.string().trim().min(1).max(200),
  status: jobStatusSchema.optional().default("brief"),
  brief_text: z.string().max(10000).optional().default(""),
  jam_estimasi: z.number().finite().positive().max(500).nullable().optional(),
  harga_min: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
  harga_maks: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
  harga_final: z.number().int().min(0).max(1_000_000_000).nullable().optional(),
  deadline_klien: isoDateTimeSchema.nullable().optional(),
  deadline_disepakati: isoDateTimeSchema.nullable().optional(),
  auto_schedule: z.boolean().optional().default(false),
});

export const createJobSchema = baseJobSchema.refine(
  (d) =>
    d.harga_min == null || d.harga_maks == null || d.harga_maks >= d.harga_min,
  {
    message: "harga_maks harus >= harga_min",
    path: ["harga_maks"],
  },
);

export const updateJobSchema = baseJobSchema.omit({ auto_schedule: true }).partial().refine(
  (d) =>
    d.harga_min == null || d.harga_maks == null || d.harga_maks >= d.harga_min,
  {
    message: "harga_maks harus >= harga_min",
    path: ["harga_maks"],
  },
);

export const createChatThreadSchema = z.object({
  job_id: z.uuid().nullable().optional(),
  judul: z.string().trim().min(1).max(200),
});

export const agentRunRequestSchema = z.object({
  input: z.string().trim().min(1).max(10000),
  job_id: z.uuid().nullable().optional(),
  thread_id: z.uuid().nullable().optional(),
  feedback: z.string().trim().max(1500).optional(),
});

export const updateDraftSchema = z.object({
  isi: z.string().trim().min(1).max(4000).optional(),
  status: z.enum(["draf", "disetujui", "terkirim_simulasi"]).optional(),
});

export const approvalDecisionSchema = z
  .object({
    keputusan: z.enum(["setuju", "ubah", "tolak"]),
    payload_ubah: z.record(z.string(), z.unknown()).optional(),
    alasan: z.string().trim().max(1000).optional(),
  })
  .refine(
    (d) => d.keputusan !== "tolak" || Boolean(d.alasan && d.alasan.length >= 3),
    {
      message: "alasan wajib diisi minimal 3 karakter saat menolak usulan",
      path: ["alasan"],
    },
  )
  .refine(
    (d) =>
      d.keputusan !== "ubah" ||
      (d.payload_ubah !== undefined && Object.keys(d.payload_ubah).length > 0),
    {
      message: "payload_ubah wajib diisi saat mengubah usulan",
      path: ["payload_ubah"],
    },
  );

export const calendarQuerySchema = z
  .object({
    from: ymdSchema,
    to: ymdSchema,
  })
  .refine((q) => q.to >= q.from, {
    message: "Parameter to harus >= from",
    path: ["to"],
  });

export const uuidParamSchema = z.uuid("ID harus berupa UUID valid");
