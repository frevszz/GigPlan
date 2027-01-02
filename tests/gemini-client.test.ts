import { beforeEach, describe, expect, it, vi } from "vitest";
import { generateAgentTurn } from "@/lib/llm/gemini";

const generateContent = vi.hoisted(() => vi.fn());
vi.mock("@google/genai", async (original) => ({
  ...(await original<typeof import("@google/genai")>()),
  GoogleGenAI: class {
    models = { generateContent };
  },
}));

const ok = { text: "Halo", candidates: [{ content: { role: "model", parts: [{ text: "Halo" }] } }] };
const request = { contents: [], systemInstruction: "uji" };
const apiError = (status: number, message = "{}") => Object.assign(new Error(message), { status });
const modelsCalled = () => generateContent.mock.calls.map(([p]) => p.model);

// Stands in for a service that never answers: it only ends when the caller aborts.
const neverAnswers = (p: { config: { abortSignal?: AbortSignal } }) =>
  new Promise((_, reject) => {
    p.config.abortSignal?.addEventListener("abort", () => reject(p.config.abortSignal?.reason));
  });

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "rahasia-uji");
  vi.stubEnv("GEMINI_MODEL", "gemini-3.8-flash");
  vi.stubEnv("GEMINI_MODEL_FALLBACK", "gemini-3.5-flash-lite");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  generateContent.mockReset();
});

describe("batas waktu dan kegagalan Gemini", () => {
  it("model yang diam dihentikan, lalu model cadangan dipakai", async () => {
    generateContent.mockImplementationOnce(neverAnswers).mockResolvedValueOnce(ok);
    const turn = await generateAgentTurn({ ...request, requestTimeoutMs: 30 });
    expect(turn.modelUsed).toBe("gemini-3.5-flash-lite");
    expect(modelsCalled()).toEqual(["gemini-3.8-flash", "gemini-3.5-flash-lite"]);
  });

  it("berhenti pada batas waktu keseluruhan walau semua model diam", async () => {
    generateContent.mockImplementation(neverAnswers);
    const started = Date.now();
    await expect(
      generateAgentTurn({ ...request, requestTimeoutMs: 5000, deadline: Date.now() + 60 }),
    ).rejects.toThrow("tidak menjawab dalam batas waktu");
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it.each([
    [429, "{}", "kuota"],
    [404, "{}", "model tidak tersedia"],
    [400, "API key not valid. Please pass a valid API key.", "API key ditolak"],
    [503, "{}", "sedang sibuk"],
  ])("status %i dijelaskan tanpa membocorkan isi error atau key", async (status, message, reason) => {
    generateContent.mockRejectedValue(apiError(status, `${message} rahasia-uji`));
    const error = await generateAgentTurn(request).catch((e: Error) => e);
    expect((error as Error).message).toContain(reason);
    const logged = JSON.stringify(vi.mocked(console.warn).mock.calls);
    expect(logged).toContain(reason);
    expect((error as Error).message + logged).not.toContain("rahasia-uji");
  });

  it("melanjutkan dengan model yang terakhir berhasil", async () => {
    generateContent.mockResolvedValueOnce(ok);
    await generateAgentTurn({ ...request, preferredModel: "gemini-3.5-flash-lite" });
    expect(modelsCalled()).toEqual(["gemini-3.5-flash-lite"]);
  });

  it("pemikiran ringan hanya untuk Gemini 3 Flash; 2.5 tetap memakai pengaturan lama", async () => {
    generateContent.mockResolvedValue(ok);
    await generateAgentTurn(request);
    await generateAgentTurn({ ...request, preferredModel: "gemini-3.5-flash-lite" });
    vi.stubEnv("GEMINI_MODEL", "gemini-2.5-flash");
    await generateAgentTurn(request);
    const configs = generateContent.mock.calls.map(([p]) => p.config);
    expect(configs.map((c) => c.thinkingConfig?.thinkingLevel)).toEqual(["LOW", undefined, undefined]);
    expect(configs.map((c) => c.temperature)).toEqual([undefined, undefined, 0.2]);
  });
});
