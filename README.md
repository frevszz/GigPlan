# GigPlan

Agen AI pengatur waktu, kapasitas kuliah, dan rekomendasi harga untuk mahasiswa freelancer (Tech League 2026 - Software Development).

## Key Features

- **Pemahaman brief & klarifikasi**: menempelkan brief klien di Ruang Agen (`/agent-room`) untuk dianalisis menjadi ringkasan, deliverable, asumsi, skor kompleksitas 1-5, estimasi jam, dan pertanyaan balik.
- **Rekomendasi harga transparan**: perhitungan deterministik kisaran harga (`harga_min`, `harga_maks` termasuk 2 revisi, dan opsi biaya kilat) berdasarkan tarif di Pengaturan.
- **Penjadwalan sadar jadwal kuliah & ujian**: kalender internal (`/calendar`) tampilan Minggu, Bulan, dan Agenda dalam zona `Asia/Jakarta` (WIB), memotong jadwal kuliah, musim UTS/UAS, job aktif, dan jeda antar-blok, plus ekspor `.ics`.
- **Gerbang persetujuan (human-in-the-loop)**: seluruh alat tulis agen hanya membuat baris di `pending_actions` berupa kartu "sebelum dan sesudah" (Setuju, Ubah, atau Tolak dengan alasan untuk revisi otomatis).
- **Log aktivitas agen**: menampilkan urutan pemanggilan 10 alat terdaftar, argumen, dan status eksekusi pada setiap run.
- **Papan Job & Detail Pekerjaan**: daftar job aktif dan selesai (`/jobs`, `/jobs/[id]`) lengkap dengan opsi tambah job manual otomatis ke kalender, tombol tandai selesai, dan nomor kontak klien.

## Tech Stack

- Framework: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4
- Validasi & waktu: Zod 4, `date-fns`, `date-fns-tz` (`Asia/Jakarta`)
- Basis data: Supabase Postgres + Row Level Security (`@supabase/supabase-js`) dengan fallback lokal otomatis untuk pratinjau
- Autentikasi: Clerk (`@clerk/nextjs`) dengan integrasi Third-Party Auth Supabase
- AI: Gemini API (`@google/genai`) dengan retry/fallback model dan 10 function declarations
- Pengujian: Vitest

## System Prerequisites

- Node.js 22+ (disarankan Node 24 LTS) dan `npm`
- Opsional untuk mode produksi: akun Supabase, Clerk, dan Google AI Studio (Gemini)

## Environment Variables

Salin `.env.example` ke `.env.local`. Tanpa `.env.local`, aplikasi tetap dapat dijalankan penuh dalam **Mode Demo Lokal** menggunakan data sintetis. Lihat rincian lengkap pengisian kunci untuk setiap anggota tim di [docs/SETUP-API-KEYS.md](docs/SETUP-API-KEYS.md).

## Getting Started

```bash
npm install
npm test
npm run dev
```

Buka http://localhost:3000 di browser.

## Usage Example

1. Buka `/` (Dashboard) untuk melihat kapasitas minggu ini (termasuk blok Masa UAS), kartu usulan menunggu keputusan, dan job aktif.
2. Buka `/agent-room`, tempel brief klien yang ambigu, lalu kirim. Tinjau **Log aktivitas agen** dan **Kartu Persetujuan**.
3. Coba **Tolak & Revisi** dengan alasan (misalnya "geser ke minggu depan" atau "pakai biaya kilat") lalu tekan **Setuju & Jalankan**.
4. Cek `/jobs` dan `/calendar` untuk melihat job dan blok kerja baru tersimpan, lalu unduh jadwal dengan tombol **Ekspor .ics**.

## Demo Credentials

- **Mode Demo Lokal (tanpa Clerk env)**: akses langsung http://localhost:3000 sebagai akun sintetis **Rani Prameswari** (`user_demo_rani`). Gunakan tombol **Reset Data Demo** di menu profil kanan atas atau halaman `/settings` untuk mengembalikan data awal.
- **Mode Produksi (Clerk aktif)**: buat 2-3 akun demo sintetis di dashboard Clerk, masukkan User ID ke `DEMO_USER_IDS`, dan cantumkan kredensial email/password akun demo sintetis di sini sebelum final submission.

## Contributors

Kontributor yang sudah melakukan commit pada branch `main` (lihat juga [Graphs -> Contributors](https://github.com/frevszz/GigPlan/graphs/contributors) dan [Commits](https://github.com/frevszz/GigPlan/commits/main)):

| GitHub | Nama | Bagian | Commit |
|--------|------|--------|--------|
| [@frevszz](https://github.com/frevszz) | Farell Dio Revianzha | Frontend | [Lihat commit](https://github.com/frevszz/GigPlan/commits/main/?author=frevszz) |
| [@mieayam77](https://github.com/mieayam77) | Masir | Backend | [Lihat commit](https://github.com/frevszz/GigPlan/commits/main/?author=mieayam77) |

## License and Acknowledgments

Seluruh data demo bersifat sintetis/fiktif. Daftar pustaka dan lisensi merujuk pada `package.json` (Next.js, React, Tailwind CSS, Zod, date-fns, date-fns-tz, lucide-react, `@supabase/supabase-js`, Vitest berlisensi MIT; `@google/genai` berlisensi Apache-2.0; Clerk sebagai layanan hosted).
