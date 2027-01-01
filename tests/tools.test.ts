import { describe, expect, it } from "vitest";
import { toolSchemas } from "@/lib/agent/schemas";
import { approvalDecisionSchema, createClassScheduleSchema } from "@/lib/schemas/api";

describe("toolSchemas guardrails", () => {
  it("validates all 10 registered agent tools", () => {
    expect(Object.keys(toolSchemas).sort()).toEqual([
      "calculate_price",
      "check_conflicts",
      "find_free_slots",
      "get_active_jobs",
      "get_class_schedule",
      "get_user_settings",
      "propose_client_reply",
      "propose_create_job",
      "propose_schedule_blocks",
      "submit_brief_analysis",
    ]);
  });

  it("rejects unreasonable hours or out-of-range complexity in calculate_price", () => {
    expect(
      toolSchemas.calculate_price.safeParse({
        jam_estimasi: 0,
        kompleksitas: 3,
      }).success,
    ).toBe(false);

    expect(
      toolSchemas.calculate_price.safeParse({
        jam_estimasi: 600,
        kompleksitas: 3,
      }).success,
    ).toBe(false);

    expect(
      toolSchemas.calculate_price.safeParse({
        jam_estimasi: 10,
        kompleksitas: 6,
      }).success,
    ).toBe(false);
  });

  it("rejects inverted time blocks in propose_schedule_blocks", () => {
    const res = toolSchemas.propose_schedule_blocks.safeParse({
      job_id: "11111111-1111-4111-8111-111111111101",
      blok: [
        {
          mulai: "2027-01-04T15:00:00+07:00",
          selesai: "2027-01-04T13:00:00+07:00",
        },
      ],
    });
    expect(res.success).toBe(false);
  });

  it("accepts valid submit_brief_analysis payload", () => {
    const res = toolSchemas.submit_brief_analysis.safeParse({
      job_id: "11111111-1111-4111-8111-111111111101",
      ringkasan: "Landing page promosi kopi musiman dengan CTA WhatsApp.",
      deliverables: ["Desain Figma", "Implementasi halaman responsif"],
      asumsi: ["Materi foto dari klien"],
      bagian_belum_jelas: ["Jumlah revisi"],
      pertanyaan_klarifikasi: ["Berapa maksimal revisi yang diinginkan?"],
      kompleksitas: 3,
      jam_estimasi: 14,
    });
    expect(res.success).toBe(true);
  });
});

describe("API schemas", () => {
  it("requires a reason when rejecting a pending action", () => {
    const missingReason = approvalDecisionSchema.safeParse({
      keputusan: "tolak",
    });
    expect(missingReason.success).toBe(false);

    const withReason = approvalDecisionSchema.safeParse({
      keputusan: "tolak",
      alasan: "Slot hari Selasa bentrok dengan rapat organisasi.",
    });
    expect(withReason.success).toBe(true);
  });

  it("rejects class schedule when jam_selesai <= jam_mulai", () => {
    const res = createClassScheduleSchema.safeParse({
      mata_kuliah: "Algoritma",
      hari: 2,
      jam_mulai: "14:00",
      jam_selesai: "12:00",
      tanggal_mulai_semester: "2026-09-01",
      tanggal_selesai_semester: "2027-02-28",
    });
    expect(res.success).toBe(false);
  });
});
