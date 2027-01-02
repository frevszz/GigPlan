import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type Content,
  type FunctionDeclaration,
  type GenerateContentConfig,
} from "@google/genai";
import { getServerEnv } from "@/lib/utils/env";

export const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "submit_brief_analysis",
    description:
      "Catat hasil analisis terstruktur dari brief klien di log tanpa mengubah job (ringkasan, deliverable, asumsi, bagian belum jelas, pertanyaan klarifikasi, kompleksitas 1-5, estimasi jam).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        job_id: { type: Type.STRING, description: "UUID job terkait, kosongkan jika belum ada job" },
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
      "Hitung slot waktu kosong untuk N jam kerja (dengan cadangan revisi) yang menghindari jadwal kuliah, ujian, job lain, dan jeda. Jika tidak cukup sampai tanggal_batas, hasilnya memuat alternatif_geser_deadline.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        jam_estimasi: { type: Type.NUMBER },
        tanggal_mulai: { type: Type.STRING, description: "YYYY-MM-DD opsional" },
        tanggal_batas: { type: Type.STRING, description: "YYYY-MM-DD opsional" },
        cadangan_persen: { type: Type.NUMBER, description: "Default 20" },
        tanggal_dikecualikan: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Tanggal YYYY-MM-DD yang diminta pengguna untuk tidak dipakai",
        },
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
      "Usulkan pembuatan atau pembaruan job ke kartu persetujuan (tidak menulis langsung ke tabel jobs). Untuk job baru, sertakan blok_usulan dan draf_balasan di sini karena job belum punya ID.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        job_id: { type: Type.STRING },
        klien: { type: Type.STRING },
        judul: { type: Type.STRING },
        status: { type: Type.STRING },
        jam_estimasi: { type: Type.NUMBER },
        harga_min: { type: Type.INTEGER },
        harga_maks: { type: Type.INTEGER },
        harga_final: {
          type: Type.INTEGER,
          description: "Hanya jika pengguna menetapkan angkanya atau meminta biaya kilat",
        },
        deadline_klien: {
          type: Type.STRING,
          description: "ISO 8601 dengan offset. Isi hanya jika klien menyebut tanggal pasti.",
        },
        blok_usulan: {
          type: Type.ARRAY,
          description: "Hanya job baru: blok dari find_free_slots yang terpenuhi=true, atau dari alternatif_geser_deadline",
          items: {
            type: Type.OBJECT,
            properties: {
              mulai: { type: Type.STRING },
              selesai: { type: Type.STRING },
            },
            required: ["mulai", "selesai"],
          },
        },
        draf_balasan: {
          type: Type.STRING,
          description: "Hanya job baru: draf balasan atau pertanyaan untuk klien",
        },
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

const REQUEST_TIMEOUT_MS = 25_000;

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

// Returns a fixed sentence only. The raw error can hold request details, so it is never shown.
function describeFailure(error: unknown, timedOut: boolean): string {
  if (timedOut) return "tidak menjawab dalam batas waktu";
  const msg = error instanceof Error ? error.message : String(error);
  const status = (error as { status?: number } | null)?.status;
  if (status === 401 || status === 403 || /API[_ ]KEY/i.test(msg)) return "API key ditolak";
  if (status === 404) return "model tidak tersedia untuk akun ini";
  if (status === 429) return "kuota atau batas permintaan tercapai";
  if (status === 400) return "permintaan ditolak";
  if (status !== undefined && status >= 500) return "layanan sedang sibuk";
  return "tidak dapat dihubungi";
}

// Gemini 3 drops the sampling settings and thinks at medium effort by default. Low keeps the
// multi-step loop responsive; Flash-Lite already defaults to minimal, and 2.5 has no levels.
function modelConfig(model: string): GenerateContentConfig {
  if (!model.startsWith("gemini-3")) return { temperature: 0.2 };
  if (model.includes("lite")) return {};
  return { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } };
}

export interface GeminiTurnResult {
  text: string;
  functionCalls: Array<{ id?: string; name: string; args: Record<string, unknown> }>;
  // Untouched model content. It carries thought signatures that must be sent back as received.
  content?: Content;
  modelUsed: string;
}

export async function generateAgentTurn(params: {
  contents: Content[];
  systemInstruction: string;
  // Epoch ms shared by all turns of one run.
  deadline?: number;
  // The model that answered the previous turn, so a run does not switch back and forth.
  preferredModel?: string;
  requestTimeoutMs?: number;
}): Promise<GeminiTurnResult> {
  const env = getServerEnv();
  if (!env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY belum diisi.");
  }

  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  const models = [params.preferredModel, env.GEMINI_MODEL, env.GEMINI_MODEL_FALLBACK].filter(
    (m, idx, arr): m is string => Boolean(m) && arr.indexOf(m) === idx,
  );
  const deadline = params.deadline ?? Number.POSITIVE_INFINITY;
  const requestTimeoutMs = params.requestTimeoutMs ?? REQUEST_TIMEOUT_MS;

  const failures: string[] = [];

  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const timeLeft = Math.min(requestTimeoutMs, deadline - Date.now());
      if (timeLeft <= 0) {
        failures.push(`${model}: ${describeFailure(null, true)}`);
        break;
      }
      const abortSignal = AbortSignal.timeout(timeLeft);
      try {
        const response = await ai.models.generateContent({
          model,
          contents: params.contents,
          config: {
            ...modelConfig(model),
            systemInstruction: params.systemInstruction,
            tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
            abortSignal,
          },
        });

        const calls = (response.functionCalls ?? [])
          .filter((fc): fc is { id?: string; name: string; args?: Record<string, unknown> } =>
            Boolean(fc.name),
          )
          .map((fc) => ({
            ...(fc.id ? { id: fc.id } : {}),
            name: fc.name,
            args: fc.args ?? {},
          }));

        return {
          text: response.text ?? "",
          functionCalls: calls,
          content: response.candidates?.[0]?.content,
          modelUsed: model,
        };
      } catch (error) {
        if (!abortSignal.aborted && isRetryableStatus(error) && attempt === 0) {
          await new Promise((r) => setTimeout(r, 800));
          continue;
        }
        const failure = `${model}: ${describeFailure(error, abortSignal.aborted)}`;
        console.warn(`[agen] Gemini gagal. ${failure}`);
        failures.push(failure);
        break;
      }
    }
  }

  const unavailable = new Error(failures.join("; ") || "Gagal memanggil Gemini API.");
  unavailable.name = "GeminiUnavailableError";
  throw unavailable;
}
