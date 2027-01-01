import { createHash } from "node:crypto";
import type {
  AgentRun,
  AgentStep,
  BlockedDate,
  ChatMessage,
  ChatThread,
  ClassSchedule,
  ClientDraft,
  Job,
  JobBlock,
  PendingAction,
  Profile,
} from "@/types";
import {
  addDaysToYmd,
  DEFAULT_TIMEZONE,
  formatDateYmdInZone,
  getDayOfWeekFromYmd,
} from "@/lib/utils/time";

export interface LocalUserDataset {
  profile: Profile;
  class_schedules: ClassSchedule[];
  blocked_dates: BlockedDate[];
  jobs: Job[];
  job_blocks: JobBlock[];
  agent_runs: AgentRun[];
  agent_steps: AgentStep[];
  pending_actions: PendingAction[];
  client_drafts: ClientDraft[];
  chat_threads: ChatThread[];
  chat_messages: ChatMessage[];
}

export function getCurrentMondayYmd(now = new Date(), tz = DEFAULT_TIMEZONE): string {
  const todayYmd = formatDateYmdInZone(now, tz);
  const dow = getDayOfWeekFromYmd(todayYmd); // 0=Sun..6=Sat
  const offsetToMonday = (dow + 6) % 7;
  return addDaysToYmd(todayYmd, -offsetToMonday);
}

function seededUuid(userId: string, key: string): string {
  const hex = createHash("sha256").update(`${userId}:${key}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export function buildDemoDataset(userId: string, now = new Date()): LocalUserDataset {
  const nowIso = now.toISOString();
  const monday = getCurrentMondayYmd(now, DEFAULT_TIMEZONE);
  const semesterStart = addDaysToYmd(monday, -90);
  const semesterEnd = addDaysToYmd(monday, 120);

  const wednesday = addDaysToYmd(monday, 2);
  const thursday = addDaysToYmd(monday, 3);
  const friday = addDaysToYmd(monday, 4);
  const saturday = addDaysToYmd(monday, 5);
  const nextMonday = addDaysToYmd(monday, 7);
  const nextTuesday = addDaysToYmd(monday, 8);
  const nextWednesday = addDaysToYmd(monday, 9);
  const day10 = addDaysToYmd(monday, 10);

  const kopiId = seededUuid(userId, "job:kopi");
  const batikId = seededUuid(userId, "job:batik");
  const bemId = seededUuid(userId, "job:bem");
  const sinarId = seededUuid(userId, "job:sinar");
  const kawanId = seededUuid(userId, "job:kawan");
  const awanId = seededUuid(userId, "job:awan");

  const runId = seededUuid(userId, "run:1");
  const threadKopiId = seededUuid(userId, "thread:kopi");
  const threadBemId = seededUuid(userId, "thread:bem");
  const threadBatikId = seededUuid(userId, "thread:batik");
  const threadSinarId = seededUuid(userId, "thread:sinar");

  const proposedBlocks = [
    { mulai: `${thursday}T10:30:00+07:00`, selesai: `${thursday}T13:30:00+07:00` },
    { mulai: `${friday}T15:30:00+07:00`, selesai: `${friday}T18:30:00+07:00` },
    { mulai: `${nextMonday}T10:30:00+07:00`, selesai: `${nextMonday}T13:30:00+07:00` },
    { mulai: `${nextTuesday}T12:30:00+07:00`, selesai: `${nextTuesday}T15:30:00+07:00` },
    { mulai: `${nextWednesday}T11:30:00+07:00`, selesai: `${nextWednesday}T14:30:00+07:00` },
    { mulai: `${day10}T10:30:00+07:00`, selesai: `${day10}T12:18:00+07:00` },
  ];

  const draftText = [
    "Halo Kak Nadia, terima kasih sudah menghubungi untuk proyek Landing Page Kopi Senja.",
    "",
    "Sebelum kunci harga (kisaran Rp840.000 - Rp1.050.000, termasuk 2 revisi), ada beberapa hal yang perlu dipastikan:",
    "1. Apakah landing page cukup 1 halaman panjang atau beberapa halaman terpisah?",
    "2. Apakah foto menu dan galeri sudah siap dikirim?",
    `3. Karena Senin-Rabu minggu ini saya sedang UAS, jadwal pengerjaan baru bisa dimulai Kamis (${thursday}) dengan estimasi selesai ${day10}. Apakah deadline bisa digeser ke ${day10}, atau ingin opsi prioritas kilat (+25%, Rp1.312.500)?`,
    "",
    "Terima kasih!",
  ].join("\n");

  return {
    profile: {
      id: userId,
      nama: "Rani Prameswari",
      tarif_per_jam: 50000,
      jam_kerja_mulai: "08:00",
      jam_kerja_selesai: "21:00",
      max_jam_per_hari: 3,
      jeda_menit: 30,
      persen_kilat: 25,
      zona_waktu: DEFAULT_TIMEZONE,
      created_at: nowIso,
      updated_at: nowIso,
    },
    class_schedules: [
      {
        id: seededUuid(userId, "class:1"),
        user_id: userId,
        mata_kuliah: "Basis Data",
        hari: 1,
        jam_mulai: "08:00",
        jam_selesai: "10:00",
        tanggal_mulai_semester: semesterStart,
        tanggal_selesai_semester: semesterEnd,
        created_at: nowIso,
      },
      {
        id: seededUuid(userId, "class:2"),
        user_id: userId,
        mata_kuliah: "Pemrograman Web",
        hari: 2,
        jam_mulai: "10:00",
        jam_selesai: "12:00",
        tanggal_mulai_semester: semesterStart,
        tanggal_selesai_semester: semesterEnd,
        created_at: nowIso,
      },
      {
        id: seededUuid(userId, "class:3"),
        user_id: userId,
        mata_kuliah: "Desain Antarmuka",
        hari: 3,
        jam_mulai: "09:00",
        jam_selesai: "11:00",
        tanggal_mulai_semester: semesterStart,
        tanggal_selesai_semester: semesterEnd,
        created_at: nowIso,
      },
      {
        id: seededUuid(userId, "class:4"),
        user_id: userId,
        mata_kuliah: "Basis Data",
        hari: 4,
        jam_mulai: "08:00",
        jam_selesai: "10:00",
        tanggal_mulai_semester: semesterStart,
        tanggal_selesai_semester: semesterEnd,
        created_at: nowIso,
      },
      {
        id: seededUuid(userId, "class:5"),
        user_id: userId,
        mata_kuliah: "Statistik",
        hari: 5,
        jam_mulai: "13:00",
        jam_selesai: "15:00",
        tanggal_mulai_semester: semesterStart,
        tanggal_selesai_semester: semesterEnd,
        created_at: nowIso,
      },
    ],
    blocked_dates: [
      {
        id: seededUuid(userId, "blocked:1"),
        user_id: userId,
        judul: "Masa UAS · kapasitas ditutup",
        tipe: "uas",
        tanggal_mulai: monday,
        tanggal_selesai: wednesday,
        faktor_kapasitas: 0,
        created_at: nowIso,
      },
    ],
    jobs: [
      {
        id: kopiId,
        user_id: userId,
        klien: "Kopi Senja (Nadia)",
        kontak_klien: "+62 812-0000-0101",
        judul: "Landing page Kopi Senja",
        status: "negosiasi",
        brief_text:
          "Bikin landing page buat brand kopi lokal. Ada halaman menu, galeri foto, sama form kontak. Yang penting keliatan modern dan cepat jadi, minggu depan butuh buat launching.",
        brief_analysis: {
          ringkasan:
            "Klien membutuhkan landing page modern untuk peluncuran brand kopi lokal dengan bagian menu, galeri foto, dan form kontak.",
          deliverables: [
            "Struktur landing page dan navigasi responsif",
            "Bagian katalog menu dan galeri foto",
            "Form kontak dan tombol pemesanan",
          ],
          asumsi: [
            "Tarif dasar Rp50.000/jam dari Pengaturan",
            "Termasuk maksimal 2 kali revisi",
            "Foto menu dan galeri disiapkan klien",
            "Kapasitas kerja 3 jam/hari di luar jadwal kuliah",
          ],
          bagian_belum_jelas: [
            "Jumlah halaman pasti",
            "Jumlah revisi yang diharapkan",
            "Kesiapan aset foto dan logo",
            "Tanggal deadline pasti dari 'minggu depan'",
          ],
          pertanyaan_klarifikasi: [
            "Apakah landing page cukup 1 halaman panjang atau beberapa halaman?",
            "Berapa kali revisi yang diharapkan?",
            "Apakah foto menu dan galeri sudah siap?",
            `Apakah deadline bisa digeser ke ${day10} karena minggu ini sedang UAS?`,
          ],
          kompleksitas: 3,
          jam_estimasi: 14,
        },
        jam_estimasi: 14,
        harga_min: 840000,
        harga_maks: 1050000,
        harga_final: null,
        deadline_klien: `${monday}T17:00:00+07:00`,
        deadline_disepakati: `${day10}T17:00:00+07:00`,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: bemId,
        user_id: userId,
        klien: "BEM Fakultas Ilmu Komputer",
        kontak_klien: "+62 812-0000-0102",
        judul: "Poster event kampus",
        status: "negosiasi",
        brief_text:
          "Butuh desain poster seminar teknologi kampus ukuran A3 cetak dan adaptasi Instagram Feed serta Story.",
        brief_analysis: null,
        jam_estimasi: 6,
        harga_min: 400000,
        harga_maks: 500000,
        harga_final: null,
        deadline_klien: `${addDaysToYmd(monday, 9)}T17:00:00+07:00`,
        deadline_disepakati: null,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: batikId,
        user_id: userId,
        klien: "Batik Laras",
        kontak_klien: "+62 812-0000-0103",
        judul: "Redesign katalog UMKM",
        status: "dikerjakan",
        brief_text:
          "Redesign halaman katalog produk UMKM batik lengkap dengan filter motif, detail ukuran, dan CTA WhatsApp.",
        brief_analysis: null,
        jam_estimasi: 12,
        harga_min: 1000000,
        harga_maks: 1250000,
        harga_final: 1250000,
        deadline_klien: `${saturday}T18:00:00+07:00`,
        deadline_disepakati: `${saturday}T18:00:00+07:00`,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: sinarId,
        user_id: userId,
        klien: "CV Sinar Abadi",
        kontak_klien: "+62 812-0000-0104",
        judul: "Company profile CV Sinar Abadi",
        status: "brief",
        brief_text:
          "Website company profile 5 halaman untuk distributor bahan bangunan dengan katalog produk dan form penawaran.",
        brief_analysis: null,
        jam_estimasi: 20,
        harga_min: 1400000,
        harga_maks: 1750000,
        harga_final: null,
        deadline_klien: `${addDaysToYmd(monday, 17)}T17:00:00+07:00`,
        deadline_disepakati: null,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: kawanId,
        user_id: userId,
        klien: "Kawan Rasa",
        kontak_klien: "+62 812-0000-0105",
        judul: "Desain menu digital",
        status: "selesai",
        brief_text: "Menu digital QR untuk kafe lokal dengan tampilan mobile-first.",
        brief_analysis: null,
        jam_estimasi: 8,
        harga_min: 600000,
        harga_maks: 750000,
        harga_final: 700000,
        deadline_klien: `${addDaysToYmd(monday, -3)}T17:00:00+07:00`,
        deadline_disepakati: `${addDaysToYmd(monday, -3)}T17:00:00+07:00`,
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: awanId,
        user_id: userId,
        klien: "Studio Awan",
        kontak_klien: "+62 812-0000-0106",
        judul: "Identitas visual",
        status: "selesai",
        brief_text: "Pembuatan logo, palet warna, tipografi, dan template feed Instagram.",
        brief_analysis: null,
        jam_estimasi: 12,
        harga_min: 850000,
        harga_maks: 1050000,
        harga_final: 950000,
        deadline_klien: `${addDaysToYmd(monday, -10)}T17:00:00+07:00`,
        deadline_disepakati: `${addDaysToYmd(monday, -10)}T17:00:00+07:00`,
        created_at: nowIso,
        updated_at: nowIso,
      },
    ],
    job_blocks: [
      {
        id: seededUuid(userId, "block:1"),
        user_id: userId,
        job_id: batikId,
        mulai: `${saturday}T13:00:00+07:00`,
        selesai: `${saturday}T16:00:00+07:00`,
        status: "aktif",
        created_at: nowIso,
      },
    ],
    agent_runs: [
      {
        id: runId,
        user_id: userId,
        job_id: kopiId,
        input:
          "Bikin landing page buat brand kopi lokal. Ada halaman menu, galeri foto, sama form kontak. Yang penting keliatan modern dan cepat jadi, minggu depan butuh buat launching.",
        status: "menunggu_persetujuan",
        error_message: null,
        dibuat_pada: nowIso,
      },
    ],
    agent_steps: [
      {
        id: seededUuid(userId, "step:1"),
        run_id: runId,
        user_id: userId,
        nomor: 1,
        nama_alat: "get_user_settings",
        argumen: {},
        hasil: { tarif_per_jam: 50000, max_jam_per_hari: 3, jeda_menit: 30, persen_kilat: 25 },
        status: "berhasil",
        dibuat_pada: nowIso,
      },
      {
        id: seededUuid(userId, "step:2"),
        run_id: runId,
        user_id: userId,
        nomor: 2,
        nama_alat: "submit_brief_analysis",
        argumen: { job_id: kopiId, kompleksitas: 3, jam_estimasi: 14 },
        hasil: { saved: true, jam_estimasi: 14 },
        status: "berhasil",
        dibuat_pada: nowIso,
      },
      {
        id: seededUuid(userId, "step:3"),
        run_id: runId,
        user_id: userId,
        nomor: 3,
        nama_alat: "calculate_price",
        argumen: { jam_estimasi: 14, kompleksitas: 3, revisi_termasuk: 2, kilat: false },
        hasil: { harga_min: 840000, harga_maks: 1050000, faktor_kompleksitas: 1.2 },
        status: "berhasil",
        dibuat_pada: nowIso,
      },
      {
        id: seededUuid(userId, "step:4"),
        run_id: runId,
        user_id: userId,
        nomor: 4,
        nama_alat: "find_free_slots",
        argumen: { jam_estimasi: 14, cadangan_persen: 20 },
        hasil: {
          jam_dengan_cadangan: 16.8,
          hari_terpakai: 6,
          tanggal_selesai_tercepat: `${day10}T12:18:00+07:00`,
        },
        status: "berhasil",
        dibuat_pada: nowIso,
      },
      {
        id: seededUuid(userId, "step:5"),
        run_id: runId,
        user_id: userId,
        nomor: 5,
        nama_alat: "propose_schedule_blocks",
        argumen: { job_id: kopiId, jumlah_blok: 6 },
        hasil: { pending_action: "menunggu", ada_bentrok: false },
        status: "berhasil",
        dibuat_pada: nowIso,
      },
      {
        id: seededUuid(userId, "step:6"),
        run_id: runId,
        user_id: userId,
        nomor: 6,
        nama_alat: "propose_client_reply",
        argumen: { job_id: kopiId },
        hasil: { pending_action: "menunggu" },
        status: "berhasil",
        dibuat_pada: nowIso,
      },
    ],
    pending_actions: [
      {
        id: seededUuid(userId, "action:1"),
        run_id: runId,
        user_id: userId,
        tipe_aksi: "schedule_blocks",
        payload: {
          job_id: kopiId,
          blok: proposedBlocks,
        },
        pratinjau: {
          job_id: kopiId,
          judul_job: "Landing page Kopi Senja",
          ringkasan: `Deadline klien bentrok Masa UAS (${monday} s.d. ${wednesday}). Agen mengusulkan 6 blok kerja (16,8 jam termasuk cadangan 20%) mulai Kamis dengan estimasi selesai ${day10}.`,
          sebelum: [],
          sesudah: proposedBlocks,
          ada_bentrok: false,
          bentrok: [],
        },
        status: "menunggu",
        alasan: null,
        diputuskan_pada: null,
        dibuat_pada: nowIso,
      },
      {
        id: seededUuid(userId, "action:2"),
        run_id: runId,
        user_id: userId,
        tipe_aksi: "client_reply",
        payload: {
          job_id: kopiId,
          isi: draftText,
        },
        pratinjau: {
          job_id: kopiId,
          klien: "Kopi Senja (Nadia)",
          judul_job: "Landing page Kopi Senja",
          sebelum: null,
          sesudah: { isi: draftText, status: "draf" },
        },
        status: "menunggu",
        alasan: null,
        diputuskan_pada: null,
        dibuat_pada: nowIso,
      },
    ],
    client_drafts: [],
    chat_threads: [
      {
        id: threadKopiId,
        user_id: userId,
        job_id: kopiId,
        judul: "Landing page Kopi Senja",
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: threadBemId,
        user_id: userId,
        job_id: bemId,
        judul: "Poster event kampus",
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: threadBatikId,
        user_id: userId,
        job_id: batikId,
        judul: "Redesign katalog UMKM",
        created_at: nowIso,
        updated_at: nowIso,
      },
      {
        id: threadSinarId,
        user_id: userId,
        job_id: sinarId,
        judul: "Company profile CV Sinar Abadi",
        created_at: nowIso,
        updated_at: nowIso,
      },
    ],
    chat_messages: [
      {
        id: seededUuid(userId, "msg:1"),
        thread_id: threadKopiId,
        user_id: userId,
        run_id: runId,
        role: "user",
        content:
          "Bikin landing page buat brand kopi lokal. Ada halaman menu, galeri foto, sama form kontak. Yang penting keliatan modern dan cepat jadi, minggu depan butuh buat launching.",
        created_at: nowIso,
      },
      {
        id: seededUuid(userId, "msg:2"),
        thread_id: threadKopiId,
        user_id: userId,
        run_id: runId,
        role: "assistant",
        content: `Brief Kopi Senja sudah dianalisis: kompleksitas 3/5, estimasi 14 jam (+20% cadangan revisi = 16,8 jam), kisaran harga Rp840.000 - Rp1.050.000 (tarif Rp50.000/jam, termasuk 2 revisi).\n\nMasa UAS (${monday} s.d. ${wednesday}) menutup kapasitas awal minggu. Saya menyiapkan 6 blok kerja mulai Kamis (${thursday}) hingga ${day10} serta draf pertanyaan klarifikasi klien. Tinjau kartu persetujuan di bawah sebelum data disimpan ke kalender.`,
        created_at: nowIso,
      },
      {
        id: seededUuid(userId, "msg:3"),
        thread_id: threadBemId,
        user_id: userId,
        run_id: null,
        role: "assistant",
        content:
          "Ruang obrolan untuk Poster event kampus (BEM FIK). Tempel brief terbaru atau tanyakan estimasi harga dan slot jadwal.",
        created_at: nowIso,
      },
      {
        id: seededUuid(userId, "msg:4"),
        thread_id: threadBatikId,
        user_id: userId,
        run_id: null,
        role: "assistant",
        content:
          "Ruang obrolan untuk Redesign katalog UMKM (Batik Laras). Status saat ini Sedang dikerjakan dengan 1 blok kerja aktif pada Sabtu pukul 13.00-16.00 WIB.",
        created_at: nowIso,
      },
      {
        id: seededUuid(userId, "msg:5"),
        thread_id: threadSinarId,
        user_id: userId,
        run_id: null,
        role: "assistant",
        content:
          "Ruang obrolan untuk Company profile CV Sinar Abadi. Brief belum diproses penuh; kirim pesan 'Proses brief ini' atau tempel detail revisi klien.",
        created_at: nowIso,
      },
    ],
  };
}
