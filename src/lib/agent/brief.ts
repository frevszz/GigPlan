import { classifyMessage } from "@/lib/agent/scope";
import type { ChatMessage, Job } from "@/types";
import {
  addDaysToYmd,
  combineDateAndTime,
  enumerateDatesYmd,
  formatIsoInZone,
} from "@/lib/utils/time";

export const REVISION_PREFIX = "Revisi usulan: ";
const ASSUMED_DEADLINE_TIME = "17:00";

type DateRole = "tenggat" | "hindari" | "mulai" | null;

export interface DateMention {
  ymd: string;
  jam: string | null;
  peran: DateRole;
  // True when the year or the calendar date was derived rather than written by the user.
  turunan: boolean;
}

export interface ResolvedDeadline {
  iso: string | null;
  ymd: string | null;
  catatan: string[];
}

const MONTHS: Array<[string, number]> = [
  ["januari|jan", 1],
  ["februari|feb", 2],
  ["maret|mar", 3],
  ["april|apr", 4],
  ["mei", 5],
  ["juni|jun", 6],
  ["juli|jul", 7],
  ["agustus|agu|agt", 8],
  ["september|sept|sep", 9],
  ["oktober|okt", 10],
  ["november|nov", 11],
  ["desember|des", 12],
];
const MONTH_PATTERN = MONTHS.map(([names]) => names).join("|");

const ROLE_KEYWORDS: Array<[Exclude<DateRole, null>, RegExp]> = [
  [
    "tenggat",
    /deadline|tenggat|paling lambat|jatuh tempo|jangan (?:lewat|melewati)|sebelum|selesai|geser|launching|dikumpul\w*|butuh/g,
  ],
  [
    "hindari",
    /kecuali\w*|hindari|jangan|(?:tidak|nggak|gak|ga|tak) bisa|kosongkan|libur|lewati|skip|berhalangan|tanpa/g,
  ],
  ["mulai", /mulai|dimulai|sejak|geser jadwal|jadwalkan/g],
];

function toValidYmd(year: number, month: number, day: number): string | null {
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt.toISOString().slice(0, 10);
}

function monthNumber(name: string): number {
  return MONTHS.find(([names]) => names.split("|").includes(name))?.[1] ?? 0;
}

function lastRole(segment: string): DateRole {
  let best: { role: DateRole; end: number } = { role: null, end: -1 };
  for (const [role, pattern] of ROLE_KEYWORDS) {
    for (const match of segment.matchAll(pattern)) {
      const end = match.index + match[0].length;
      if (end > best.end) best = { role, end };
    }
  }
  return best.role;
}

function roleAround(text: string, start: number, end: number): DateRole {
  const before = text.slice(0, start).split(/[.;!?\n]/).pop() ?? "";
  const after = text.slice(end, end + 40).split(/[.;,!?\n]/)[0];
  return lastRole(before) ?? lastRole(after);
}

function timeAfter(text: string, end: number): string | null {
  const match = text
    .slice(end, end + 24)
    .match(/^[\s,]*(?:pukul|jam)\s*(\d{1,2})(?:[.:](\d{2}))?/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  if (hour > 23 || minute > 59) return null;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function findDateMentions(input: string, todayYmd: string): DateMention[] {
  const text = input.toLowerCase();
  const found: DateMention[] = [];

  const add = (ymds: string[], start: number, end: number, turunan: boolean) => {
    const peran = roleAround(text, start, end);
    const jam = timeAfter(text, end);
    for (const ymd of ymds) found.push({ ymd, jam, peran, turunan });
  };

  for (const m of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) {
    const ymd = toValidYmd(Number(m[1]), Number(m[2]), Number(m[3]));
    if (ymd) add([ymd], m.index, m.index + m[0].length, false);
  }

  for (const m of text.matchAll(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g)) {
    const ymd = toValidYmd(Number(m[3]), Number(m[2]), Number(m[1]));
    if (ymd) add([ymd], m.index, m.index + m[0].length, false);
  }

  // Covers "28 Januari 2027", "21 dan 22 Januari", and "21-23 Januari".
  const named = new RegExp(
    `\\b((?:\\d{1,2}\\s*(?:,|dan|&|-|sampai|hingga)\\s*)*)(\\d{1,2})\\s+(${MONTH_PATTERN})\\b(?:\\s+(\\d{4}))?`,
    "g",
  );
  for (const m of text.matchAll(named)) {
    const month = monthNumber(m[3]);
    const currentYear = Number(todayYmd.slice(0, 4));
    const resolve = (day: number): string | null => {
      if (m[4]) return toValidYmd(Number(m[4]), month, day);
      const thisYear = toValidYmd(currentYear, month, day);
      return thisYear && thisYear >= todayYmd
        ? thisYear
        : toValidYmd(currentYear + 1, month, day);
    };
    const last = resolve(Number(m[2]));
    const earlier = [...m[1].matchAll(/\d{1,2}/g)].map((d) => resolve(Number(d[0])));
    const isRange = /-|sampai|hingga/.test(m[1]) && earlier.length === 1;
    const ymds =
      isRange && earlier[0] && last
        ? enumerateDatesYmd(earlier[0], last)
        : [...earlier, last].filter((d): d is string => Boolean(d));
    add(ymds, m.index, m.index + m[0].length, !m[4]);
  }

  for (const m of text.matchAll(/\b(\d{1,2})\s+hari lagi\b/g)) {
    add([addDaysToYmd(todayYmd, Number(m[1]))], m.index, m.index + m[0].length, true);
  }
  for (const m of text.matchAll(/\b(besok|lusa)\b/g)) {
    const start = m.index;
    const end = start + m[0].length;
    if (roleAround(text, start, end)) {
      add([addDaysToYmd(todayYmd, m[1] === "besok" ? 1 : 2)], start, end, true);
    }
  }

  return found;
}

// Texts are ordered from newest to oldest; the newest usable deadline wins.
export function resolveDeadline(params: {
  feedbacks: string[];
  briefs: string[];
  todayYmd: string;
  timeZone: string;
}): ResolvedDeadline {
  const { feedbacks, briefs, todayYmd, timeZone } = params;
  const sources = [
    ...feedbacks.map((text) => ({ text, allowUnlabelled: false })),
    ...briefs.map((text) => ({ text, allowUnlabelled: true })),
  ];

  for (const { text, allowUnlabelled } of sources) {
    const mentions = findDateMentions(text, todayYmd);
    let candidates = mentions.filter((d) => d.peran === "tenggat");
    if (candidates.length === 0 && allowUnlabelled) {
      candidates = mentions.filter((d) => d.peran === null);
    }
    const unique = [...new Set(candidates.map((d) => d.ymd))];
    if (unique.length === 0) continue;
    if (unique.length > 1) {
      return {
        iso: null,
        ymd: null,
        catatan: [
          `Ada lebih dari satu kemungkinan deadline (${unique.join(", ")}), jadi belum saya pilih.`,
        ],
      };
    }

    const picked = candidates.find((d) => d.jam) ?? candidates[0];
    const catatan: string[] = [];
    if (picked.turunan) {
      catatan.push(`Tanggal deadline saya baca sebagai ${picked.ymd}. Koreksi jika keliru.`);
    }
    if (!picked.jam) {
      catatan.push(
        `Jam deadline tidak disebut, jadi dipakai asumsi pukul 17.00 (${timeZone}).`,
      );
    }
    if (picked.ymd < todayYmd) {
      catatan.push(`Deadline ${picked.ymd} sudah lewat. Pastikan lagi tanggalnya ke klien.`);
    }
    return {
      iso: formatIsoInZone(
        combineDateAndTime(picked.ymd, picked.jam ?? ASSUMED_DEADLINE_TIME, timeZone),
        timeZone,
      ),
      ymd: picked.ymd,
      catatan,
    };
  }

  return { iso: null, ymd: null, catatan: [] };
}

interface CategoryRule {
  pattern: RegExp;
  jam: number;
  kompleksitas: 1 | 2 | 3 | 4 | 5;
  deliverables: string[];
}

const CATEGORY_RULES: CategoryRule[] = [
  {
    pattern: /company profile|5 halaman/,
    jam: 20,
    kompleksitas: 4,
    deliverables: ["Struktur website multi-halaman", "Desain responsif", "Form penawaran"],
  },
  {
    pattern: /landing page|kopi/,
    jam: 14,
    kompleksitas: 3,
    deliverables: ["Struktur landing page dan navigasi", "Bagian menu & galeri", "Form kontak"],
  },
  {
    pattern: /poster|feed|banner/,
    jam: 6,
    kompleksitas: 2,
    deliverables: ["Desain poster utama", "Adaptasi media sosial", "Berkas siap cetak"],
  },
  {
    pattern: /katalog|menu/,
    jam: 10,
    kompleksitas: 3,
    deliverables: ["Tata letak katalog responsif", "Kartu produk dan kategori"],
  },
  {
    pattern: /aplikasi|dashboard|e-commerce/,
    jam: 24,
    kompleksitas: 5,
    deliverables: ["Perancangan antarmuka utama", "Implementasi modul inti", "Pengujian dasar"],
  },
];

function findCategory(text: string): CategoryRule | null {
  const lower = text.toLowerCase();
  return CATEGORY_RULES.find((rule) => rule.pattern.test(lower)) ?? null;
}

function findHours(text: string): number | null {
  const lower = text.toLowerCase();
  for (const m of lower.matchAll(/(\d{1,3})\s*jam\b(?!\s*(?:per hari|\/\s*hari|sehari|lagi))/g)) {
    if (/dalam\s*$/.test(lower.slice(0, m.index))) continue;
    const hours = Number(m[1]);
    if (hours > 0 && hours <= 200) return hours;
  }
  return null;
}

const NUMBER_WORDS: Record<string, number> = {
  satu: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
};

function findRevisionCount(text: string): number | null {
  const match = text
    .toLowerCase()
    .match(/\b(\d{1,2}|satu|dua|tiga|empat|lima)\s*(?:x|kali)?\s*revisi\b/);
  if (!match) return null;
  const count = NUMBER_WORDS[match[1]] ?? Number(match[1]);
  return count <= 10 ? count : null;
}

function firstMatch<T>(texts: string[], finder: (text: string) => T | null): T | null {
  for (const text of texts) {
    const value = finder(text);
    if (value !== null) return value;
  }
  return null;
}

export interface BriefContext {
  // Oldest to newest messages that together describe the current brief.
  briefs: string[];
  // Oldest to newest revision notes that belong to that brief.
  feedbacks: string[];
}

function isBriefText(text: string): boolean {
  const kind = classifyMessage(text, true);
  return kind !== "sapaan" && kind !== "bantuan";
}

export function collectBriefContext(params: {
  history: ChatMessage[];
  input: string;
  feedback?: string;
  existingJob: Job | null;
}): BriefContext {
  const { history, input, feedback, existingJob } = params;
  const briefs: string[] = [];
  const feedbacks: string[] = [];

  const startsNewBrief = !feedback && findCategory(input) !== null;
  if (!startsNewBrief) {
    const userMessages = history.filter((m) => m.role === "user");
    for (let i = userMessages.length - 1; i >= 0; i -= 1) {
      const { content } = userMessages[i];
      if (content.startsWith(REVISION_PREFIX)) {
        feedbacks.unshift(content.slice(REVISION_PREFIX.length));
        continue;
      }
      if (!isBriefText(content)) continue;
      briefs.unshift(content);
      if (findCategory(content)) break;
    }
    if (briefs.length === 0 && existingJob?.brief_text) {
      briefs.push(existingJob.brief_text);
    }
  }

  const isRepeatedInput =
    input.startsWith(REVISION_PREFIX) ||
    briefs.includes(input.trim()) ||
    (Boolean(feedback) && !isBriefText(input));
  if (!isRepeatedInput || briefs.length === 0) briefs.push(input.trim());
  if (feedback?.trim()) feedbacks.push(feedback.trim());

  return { briefs, feedbacks };
}

export function needsBriefFirst(context: BriefContext, existingJob: Job | null): boolean {
  if (existingJob || context.feedbacks.length > 0) return false;
  const combined = context.briefs.join(" ");
  return (
    combined.length < 120 &&
    !findCategory(combined) &&
    findHours(combined) === null &&
    /\b(?:halo|hai|bantu|brief)\b/i.test(combined)
  );
}

export function analyzeBrief(params: {
  context: BriefContext;
  existingJob: Job | null;
  todayYmd: string;
  timeZone: string;
}) {
  const { context, existingJob, todayYmd, timeZone } = params;
  const briefsNewest = [...context.briefs].reverse();
  const feedbacksNewest = [...context.feedbacks].reverse();
  const newest = [...feedbacksNewest, ...briefsNewest];
  const briefText = context.briefs.join("\n");
  const combined = [...context.briefs, ...context.feedbacks].join(" ").toLowerCase();
  const feedbackText = context.feedbacks.join(" ").toLowerCase();

  const category = findCategory(newest[0] ?? "") ?? findCategory(combined);
  const jamEstimasi =
    firstMatch(newest, findHours) ??
    existingJob?.jam_estimasi ??
    category?.jam ??
    12;
  const kompleksitas =
    existingJob?.brief_analysis?.kompleksitas ?? category?.kompleksitas ?? 3;
  const deliverables = existingJob?.brief_analysis?.deliverables ??
    category?.deliverables ?? [
      "Perancangan awal sesuai brief",
      "Implementasi utama",
      "Penyesuaian revisi",
    ];
  const revisi = firstMatch(newest, findRevisionCount);

  const deadline = resolveDeadline({
    feedbacks: feedbacksNewest,
    briefs: briefsNewest,
    todayYmd,
    timeZone,
  });

  const feedbackDates = context.feedbacks.flatMap((text) =>
    findDateMentions(text, todayYmd),
  );
  const allDates = [
    ...feedbackDates,
    ...context.briefs.flatMap((text) => findDateMentions(text, todayYmd)),
  ];
  const tanggalDikecualikan = [
    ...new Set(allDates.filter((d) => d.peran === "hindari").map((d) => d.ymd)),
  ];
  const requestedStart = allDates.find(
    (d) => d.peran === "mulai" && d.ymd > todayYmd,
  )?.ymd;
  // Only a revision note may push the start date; "minggu depan" in a brief is the client's wish.
  const shiftDays = /minggu depan|geser jadwal/.test(feedbackText)
    ? 5
    : feedbackText.includes("tunda")
      ? 3
      : 1;
  const tanggalMulai = requestedStart ?? addDaysToYmd(todayYmd, shiftDays);

  const wantsRush = /kilat|urgent|besok|cepat/.test(combined);

  const missing: string[] = [];
  const questions: string[] = [];
  if (!/halaman|poster|logo/.test(combined)) {
    missing.push("Jumlah halaman atau ukuran deliverable");
    questions.push("Berapa jumlah halaman atau variasi desain yang dibutuhkan?");
  }
  if (revisi === null) {
    missing.push("Batas jumlah revisi yang diharapkan");
    questions.push("Apakah batas standar 2 kali revisi sudah sesuai?");
  }
  if (!/aset|foto|logo/.test(combined)) {
    missing.push("Kesiapan aset foto, teks, dan logo");
    questions.push("Apakah materi foto, logo, dan teks sudah siap dikirim?");
  }
  if (!deadline.iso && !existingJob?.deadline_klien) {
    missing.push("Tanggal deadline pasti");
    questions.push("Tanggal pasti berapa proyek ini harus sudah selesai?");
  }

  const lowerBrief = briefText.toLowerCase();
  const inferredTitle =
    existingJob?.judul ??
    (lowerBrief.includes("landing page")
      ? "Landing page klien baru"
      : lowerBrief.includes("poster")
        ? "Desain poster klien baru"
        : lowerBrief.includes("company profile")
          ? "Website company profile"
          : briefText.trim().split(/[.!?\n]/)[0].slice(0, 60) || "Proyek freelance baru");

  const clientMatch = briefText.match(
    /(?:klien|client|brand|untuk|buat)\s+([A-Z]\w*(?:\s+[A-Z]\w*){0,3})/,
  );

  return {
    briefText,
    jamEstimasi,
    kompleksitas,
    deliverables,
    revisi: revisi ?? 2,
    kontakKlien: extractPhone(briefText) ?? existingJob?.kontak_klien ?? "",
    wantsRush,
    deadline,
    tanggalMulai,
    tanggalDikecualikan,
    missing,
    questions,
    inferredTitle,
    inferredClient: existingJob?.klien ?? clientMatch?.[1]?.trim() ?? "Klien baru",
  };
}

export function extractPhone(text: string): string | null {
  return text.match(/(?:\+62|\b08)[\d\s-]{8,16}/)?.[0]?.trim() ?? null;
}
