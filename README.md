![Identitas visual GigPlan](public/image/assets/identitas.png)

# GigPlan

Aplikasi web pengatur jadwal, kapasitas kuliah, dan estimasi harga untuk mahasiswa freelancer.

## Key Features

- Analisis brief klien di Ruang Agen (`/agent-room`) menjadi ringkasan, daftar deliverable, asumsi, skor kompleksitas 1-5, estimasi jam, dan pertanyaan klarifikasi.
- Estimasi kisaran harga (`harga_min`, `harga_maks` termasuk 2 revisi, dan opsi biaya kilat) berdasarkan tarif per jam di Pengaturan.
- Kalender mingguan, bulanan, dan agenda (`/calendar`, zona `Asia/Jakarta`) yang menghitung jadwal kuliah, masa UTS/UAS, blok job aktif, jeda antar-blok, serta ekspor `.ics`.
- Persetujuan manual (human-in-the-loop): setiap usulan agen masuk ke `pending_actions` untuk ditinjau (Setuju, Ubah, atau Tolak dengan alasan) sebelum mengubah data proyek atau kalender.
- Log aktivitas agen yang mencatat urutan pemanggilan alat, argumen, dan status eksekusi pada setiap permintaan.
- Papan Job (`/jobs`) dan halaman detail proyek (`/jobs/[id]`) untuk mengelola job aktif/selesai, kontak klien, dan penambahan job manual ke kalender.

## Tech Stack

- Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4
- Zod 4, `date-fns`, `date-fns-tz`
- Supabase Postgres + Row Level Security (`@supabase/supabase-js`)
- Clerk (`@clerk/nextjs`) dengan integrasi Third-Party Auth ke Supabase
- Gemini API (`@google/genai`)
- Vitest

## System Prerequisites

- Node.js 22+ (disarankan Node 24 LTS) dan `npm`
- Akun Supabase, Clerk, dan Google AI Studio (opsional untuk menjalankan mode cloud)

## Environment Variables

Salin `.env.example` menjadi `.env.local` lalu isi variabel berikut:

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `NEXT_PUBLIC_CLERK_SIGN_IN_URL`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL`, `CLERK_SECRET_KEY`
- `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_MODEL_FALLBACK`
- `CRON_SECRET`, `DEMO_USER_IDS`

Jika `.env.local` belum diisi, aplikasi tetap bisa dijalankan secara lokal memakai penyimpanan demo sementara dengan data sintetis.

Skema database tersedia di `supabase/migrations/0001_init.sql` dan kebijakan RLS di `supabase/migrations/0002_rls.sql`.

## Getting Started

```bash
npm install
npm test
npm run dev
```

Aplikasi berjalan di http://localhost:3000.

## Usage Example

1. Buka `/` untuk melihat kapasitas minggu ini, daftar job aktif, dan usulan yang menunggu keputusan.
2. Buka `/agent-room`, tempel brief klien, lalu kirim untuk melihat hasil analisis, log pemanggilan alat, dan kartu persetujuan.
3. Pilih **Tolak & Revisi** dengan catatan perubahan (misalnya geser deadline atau tambah biaya kilat), lalu tekan **Setuju & Jalankan**.
4. Buka `/jobs` dan `/calendar` untuk memeriksa job dan blok kerja yang tersimpan, lalu ekspor jadwal lewat tombol **Ekspor .ics**.

## Demo Credentials

- Mode lokal (tanpa env Clerk): langsung buka http://localhost:3000 dengan akun demo sintetis. Gunakan tombol **Reset Data Demo** di menu profil kanan atas atau `/settings` untuk mengembalikan data awal.
- Mode produksi (dengan Clerk): gunakan akun demo sintetis yang terdaftar di `DEMO_USER_IDS`.

## License and Acknowledgments

Seluruh data demo bersifat sintetis. Dependensi yang digunakan tercantum pada `package.json` (Next.js, React, Tailwind CSS, Zod, date-fns, date-fns-tz, lucide-react, `@supabase/supabase-js`, `@google/genai`, `@clerk/nextjs`, Vitest) sesuai lisensi masing-masing.
