import type { ChatMessage } from "@/types";

interface AppFeature {
  nama: string;
  pattern: RegExp;
  isi: string;
}

// The only product facts the agent may explain. Update this list when a page or button changes.
export const APP_GUIDE: AppFeature[] = [
  {
    nama: "Ruang Agen",
    pattern: /ruang agen|agen ai|agennya|log aktivitas|riwayat chat|chat baru|tempel brief/,
    isi: "tempel brief klien, lalu agen memperkirakan jam kerja, kisaran harga, dan slot kosong. Riwayat chat dan Log aktivitas agen ada di halaman yang sama.",
  },
  {
    nama: "Kartu Persetujuan",
    pattern: /kartu|persetujuan|menyetujui|setuju|tolak|usulan/,
    isi: "usulan agen muncul sebagai kartu dengan tombol Setuju & Jalankan, Ubah, dan Tolak & Revisi. Job, blok kalender, dan draf balasan baru tersimpan setelah kamu menyetujuinya.",
  },
  {
    nama: "Papan Job",
    pattern: /papan job|\bjob\b|tandai selesai|harga final|kontak klien/,
    isi: "daftar job Sedang dikerjakan dan Selesai. Pakai Tambah job untuk mencatat job sendiri dan Tandai selesai untuk menutupnya. Buka detail job untuk mengisi kontak klien dan harga final.",
  },
  {
    nama: "Kalender",
    pattern: /kalender|jadwal|agenda|\bics\b|blok kerja/,
    isi: "tampilan Bulan, Minggu, dan Agenda yang berisi jadwal kuliah, ujian atau libur, dan blok kerja. Tombol Ekspor .ics mengunduh jadwal untuk aplikasi kalender lain.",
  },
  {
    nama: "Dashboard",
    pattern: /dashboard|dasbor|beranda/,
    isi: "ringkasan kapasitas minggu ini, usulan yang menunggu keputusanmu, dan job aktif.",
  },
  {
    nama: "Pengaturan",
    pattern:
      /pengaturan|tarif|jam kerja|batas jam|jeda|kapasitas|biaya kilat|kuliah|\buts\b|\buas\b|ujian|reset data/,
    isi: "tempat mengisi tarif per jam, jam kerja, batas jam per hari, jeda antar blok, persentase biaya kilat, jadwal kuliah, serta blok ujian atau libur. Tombol Reset Data Demo menghapus perubahanmu dan mengembalikan data contoh.",
  },
];

const APP_PURPOSE =
  "GigPlan membantu mahasiswa freelancer mengatur jadwal, kapasitas kerja, dan harga proyek.";

export function appGuideText(features: AppFeature[] = APP_GUIDE): string {
  return features.map(({ nama, isi }) => `- ${nama}: ${isi}`).join("\n");
}

// Gemini answers off-topic messages with this marker only, so the user always sees the fixed text.
export const OUT_OF_SCOPE_MARKER = "[DI_LUAR_TOPIK]";
export const OUT_OF_SCOPE_REPLY =
  "Maaf, saya hanya bisa membantu hal yang berkaitan dengan GigPlan: brief klien, estimasi jam dan harga, jadwal kerja, serta cara memakai fiturnya. Kalau pesanmu adalah brief, sebutkan jenis pekerjaan, ukuran, dan deadline.";

// A refused message is not part of any brief, so later turns must not read it again.
export function withoutRefused(history: ChatMessage[]): ChatMessage[] {
  return history.filter((message, i) => {
    const answer = message.role === "user" ? history[i + 1] : message;
    return answer?.role !== "assistant" || !answer.content.includes(OUT_OF_SCOPE_REPLY);
  });
}

const SMALL_TALK = new Set(
  "halo hai hi hey hei permisi assalamualaikum selamat pagi siang sore malam terima kasih terimakasih makasih banyak thanks ok oke okay sip siap baik mantap ya iya kak min".split(
    " ",
  ),
);
const WORK_PATTERN =
  /(?<![a-z])(?:me|men|di|peng)?(?:website|web|situs|landing page|company profile|aplikasi|app|e-commerce|toko online|ui|ux|figma|wordpress|desain|design|logo|branding|poster|banner|feed|brosur|flyer|spanduk|kemasan|undangan|katalog|buku menu|menu digital|ilustrasi|maskot|video|animasi|edit|editing|foto|artikel|konten|copywriting|caption|terjemah|transkrip|subtitle|presentasi|ppt|slide|cv|portofolio|ketik|input data|infografis|stiker|sampul|cover|thumbnail|reels|mockup|prototipe|sistem (?:kasir|informasi))(?:nya|an|kan)?(?![a-z])/;
const PROJECT_PATTERN =
  /\b(?:klien|client|brief|job|proyek|project|deadline|tenggat|pesanan|orderan|jasa|freelance|revisi|biaya kilat)(?:nya)?\b/;
const PRICE_PATTERN = /harga|tarif|biaya|ongkos|budget|bayar|murah|mahal|diskon/;
const CHANGE_PATTERN = /geser|tunda|mundur|maju|selesai|cepat|lama|\bjam\b|\bhari\b|jadwal|\bkalau\b/;
const SIZE_PATTERN = /\b\d{1,3}\s*(?:jam|hari|minggu|halaman|slide|menit|detik)\b/;
const HOW_TO_PATTERN = /\b(?:cara|caranya|bagaimana|gimana|fungsi|fungsinya|bedanya|maksudnya)\b/;
const QUESTION_START =
  /^(?:(?:halo|hai|kak|min|tolong|coba)[\s,!.]+)*(?:siapa|apa|apakah|kapan|di ?mana|kenapa|mengapa|bagaimana|gimana|berapa|jelaskan|ceritakan|sebutkan|cara)\b/;
const NEW_REQUEST_START =
  /^(?:(?:halo|hai|kak|min|tolong|coba|bantu)[\s,!.]+)*(?:buatkan|bikinkan|tuliskan|terjemahkan|kerjakan|hitungkan|carikan|abaikan|lupakan|jadilah)\b/;
const ABOUT_APP =
  /gigplan|fitur|(?:aplikasi|app|website|web|situs) ini|\bkamu (?:siapa|bisa)|(?:siapa|apa) kamu|fungsimu/;
const THIS_APP = /(?:aplikasi|app|website|web|situs) ini/g;
const HOW_TO_APP = /\bcara(?:nya)?\b|fungsi|bedanya|di ?mana|apa itu/;

export type MessageKind = "brief" | "bantuan" | "sapaan" | "di_luar";

// Keyword check for the local engine only; Gemini decides the topic from the system prompt.
export function classifyMessage(message: string, hasBrief = false): MessageKind {
  const text = message.toLowerCase().trim();
  const words = text.match(/[a-z]+/g) ?? [];
  if (words.length > 0 && words.length <= 6 && words.every((w) => SMALL_TALK.has(w))) {
    return "sapaan";
  }

  const aboutApp = ABOUT_APP.test(text) || APP_GUIDE.some((f) => f.pattern.test(text));
  const isWork = WORK_PATTERN.test(text.replace(THIS_APP, " "));
  const isProject = PROJECT_PATTERN.test(text);
  const isPrice = PRICE_PATTERN.test(text);
  const isQuestion = QUESTION_START.test(text);

  if (isQuestion || (HOW_TO_PATTERN.test(text) && !isWork)) {
    if (isWork && (isPrice || SIZE_PATTERN.test(text))) return "brief";
    const isFollowUp = isPrice || isProject || CHANGE_PATTERN.test(text);
    if (hasBrief && isFollowUp && !HOW_TO_APP.test(text)) return "brief";
    if (aboutApp) return "bantuan";
    if (isQuestion || !isProject) return "di_luar";
  }
  if (isWork || isProject) return "brief";
  if (hasBrief && !NEW_REQUEST_START.test(text)) return "brief";
  return aboutApp ? "bantuan" : "di_luar";
}

export function appHelpReply(message: string): string {
  const text = message.toLowerCase();
  const matched = APP_GUIDE.filter((f) => f.pattern.test(text));
  const features = matched.length > 0 && !ABOUT_APP.test(text) ? matched : APP_GUIDE;
  return `${features === APP_GUIDE ? `${APP_PURPOSE} Fiturnya:` : "Ini penjelasan singkatnya:"}\n${appGuideText(features)}`;
}
