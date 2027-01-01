import {
  GoogleGenAI,
  Type,
  type Content,
  type FunctionDeclaration,
} from "@google/genai";
import { getServerEnv } from "@/lib/utils/env";

export const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "submit_brief_analysis",
    description:
      "Simpan hasil analisis terstruktur dari brief klien (ringkasan, deliverable, asumsi, bagian belum jelas, pertanyaan klarifikasi, kompleksitas 1-5, estimasi jam).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        job_id: { type: Type.STRING, description: "UUID job terkait" },
        ringkasan: { type: Type.STRING },
        deliverables: { type: Type.ARRAY, items: { type: Type.STRING } },
        asumsi: { type: Type.ARRAY, items: { type: Type.STRING } },
        bagian_belum_jelas: { type: Type.ARRAY, items: { type: Type.STRING } },
        pertanyaan_klarifikasi: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        kompleksitas: { type: Type.INTEGER, description: "Skor 1 sampai 5" },
        jam_estimasi: { type: Type.NUMBER, description: "Estimasi jam kerja" },
      },
      required: [
        "job_id",
        "ringkasan",
        "deliverables",
        "asumsi",
        "bagian_belum_jelas",
        "pertanyaan_klarifikasi",
        "kompleksitas",
        "jam_estimasi",
      ],
    },
  },
  {
    name: "get_user_settings",
    description:
      "Ambil pengaturan pengguna: tarif per jam, jam kerja, batas jam per hari, jeda antar blok, persen biaya kilat, dan zona waktu.",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: "get_class_schedule",
    description: "Ambil jadwal kuliah berulang dan blok ujian/libur pada rentang tanggal.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tanggal_mulai: { type: Type.STRING, description: "YYYY-MM-DD" },
        tanggal_selesai: { type: Type.STRING, description: "YYYY-MM-DD" },
      },
      required: ["tanggal_mulai", "tanggal_selesai"],
    },
  },
  {
    name: "get_active_jobs",
    description: "Ambil daftar job aktif dan blok kerja aktif pada rentang tanggal.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        tanggal_mulai: { type: Type.STRING, description: "YYYY-MM-DD" },
        tanggal_selesai: { type: Type.STRING, description: "YYYY-MM-DD" },
      },
      required: ["tanggal_mulai", "tanggal_selesai"],
    },
  },
  {
    name: "find_free_slots",
    description:
      "Hitung slot waktu kosong untuk N jam kerja (dengan cadangan revisi) yang menghindari jadwal kuliah, ujian, job lain, dan jeda.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        jam_estimasi: { type: Type.NUMBER },
        tanggal_mulai: { type: Type.STRING, description: "YYYY-MM-DD opsional" },
        tanggal_batas: { type: Type.STRING, description: "YYYY-MM-DD opsional" },
        cadangan_persen: { type: Type.NUMBER, description: "Default 20" },
        ignore_job_id: { type: Type.STRING },
      },
      required: ["jam_estimasi"],
    },
  },
  {
    name: "check_conflicts",
    description:
      "Periksa apakah daftar blok waktu yang diusulkan bentrok dengan kuliah, ujian/libur, job aktif, atau jeda.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        blok: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              mulai: { type: Type.STRING },
              selesai: { type: Type.STRING },
            },
            required: ["mulai", "selesai"],
          },
        },
        ignore_job_id: { type: Type.STRING },
      },
      required: ["blok"],
    },
  },
  {
    name: "calculate_price",
    description:
      "Hitung kisaran harga rekomendasi berdasarkan jam estimasi, tarif pengguna, kompleksitas (1-5), revisi, dan opsi biaya kilat.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        jam_estimasi: { type: Type.NUMBER },
        kompleksitas: { type: Type.INTEGER },
        revisi_termasuk: { type: Type.INTEGER },
        kilat: { type: Type.BOOLEAN },
      },
      required: ["jam_estimasi", "kompleksitas"],
    },
  },
  {
    name: "propose_create_job",
    description:
      "Usulkan pembuatan atau pembaruan job ke kartu persetujuan (tidak menulis langsung ke tabel jobs).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        job_id: { type: Type.STRING },
        klien: { type: Type.STRING },
        kontak_klien: { type: Type.STRING },
        judul: { type: Type.STRING },
        status: { type: Type.STRING },
        brief_text: { type: Type.STRING },
        jam_estimasi: { type: Type.NUMBER },
        harga_min: { type: Type.INTEGER },
        harga_maks: { type: Type.INTEGER },
        harga_final: { type: Type.INTEGER },
        deadline_klien: { type: Type.STRING },
        deadline_disepakati: { type: Type.STRING },
      },
      required: ["klien", "judul"],
    },
  },
  {
    name: "propose_schedule_blocks",
    description:
      "Usulkan blok jadwal kerja ke kartu persetujuan (tidak menulis langsung ke kalender).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        job_id: { type: Type.STRING },
        blok: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              mulai: { type: Type.STRING },
              selesai: { type: Type.STRING },
            },
            required: ["mulai", "selesai"],
          },
        },
      },
      required: ["job_id", "blok"],
    },
  },
  {
    name: "propose_client_reply",
    description:
      "Usulkan draf balasan atau pertanyaan klarifikasi ke klien lewat kartu persetujuan.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        job_id: { type: Type.STRING },
        isi: { type: Type.STRING },
      },
      required: ["job_id", "isi"],
    },
  },
];

function isRetryableStatus(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes("429") ||
    msg.includes("500") ||
    msg.includes("503") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("UNAVAILABLE")
  );
}

export interface GeminiTurnResult {
  text: string;
  functionCalls: Array<{ name: string; args: Record<string, unknown> }>;
  modelUsed: string;
}

export async function generateAgentTurn(params: {
  contents: Content[];
  systemInstruction: string;
}): Promise<GeminiTurnResult> {
  const env = getServerEnv();
  if (!env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY belum diisi.");
  }

  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  const models = [env.GEMINI_MODEL, env.GEMINI_MODEL_FALLBACK].filter(
    (m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx,
  );

  let lastError: unknown;

  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: params.contents,
          config: {
            systemInstruction: params.systemInstruction,
            temperature: 0.2,
            tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
          },
        });

        const calls = (response.functionCalls ?? [])
          .filter((fc): fc is { name: string; args?: Record<string, unknown> } =>
            Boolean(fc.name),
          )
          .map((fc) => ({
            name: fc.name,
            args: fc.args ?? {},
          }));

        return {
          text: response.text ?? "",
          functionCalls: calls,
          modelUsed: model,
        };
      } catch (error) {
        lastError = error;
        if (isRetryableStatus(error) && attempt === 0) {
          await new Promise((r) => setTimeout(r, 800));
          continue;
        }
        break;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Gagal memanggil Gemini API.");
}
