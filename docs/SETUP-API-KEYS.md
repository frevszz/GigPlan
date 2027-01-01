# Panduan Pengisian API Key dan Deploy GigPlan

Aplikasi ini berjalan dengan arsitektur Dual-Mode:
- Tanpa mengisi `.env.local`, seluruh halaman (`Dashboard`, `Papan Job`, `Detail Job`, `Kalender`, `Ruang Agen`, `Pengaturan`) langsung terbuka memakai penyimpanan lokal sintetis dan eksekusi 10 alat backend deterministik.
- Begitu variabel lingkungan diisi di `.env.local` (lokal) atau Vercel Environment Variables (produksi), backend otomatis beralih ke Supabase RLS, Clerk Auth, dan Gemini API tanpa ubah kode.

Cek status aktif tiap layanan kapan saja di halaman `/settings` atau `GET /api/health`.

## 1. Salin berkas lingkungan

Buat berkas `.env.local` di root proyek dengan menyalin `.env.example`. Jangan pernah commit `.env.local` ke Git.

## 2. Bagian yang perlu diisi anggota tim

### A. Supabase (Backend / Masir)

Variabel yang diisi di `.env.local` dan Vercel:
- `NEXT_PUBLIC_SUPABASE_URL` (Project Settings -> API -> Project URL)
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Project Settings -> API -> anon / publishable key)
- `SUPABASE_SERVICE_ROLE_KEY` (Project Settings -> API -> service_role key; khusus server untuk cron keepalive dan reset akun demo)

Langkah SQL di Supabase SQL Editor (pilih region Singapura):
1. Jalankan `supabase/migrations/0001_init.sql` (membuat 11 tabel, index FK, dan constraint).
2. Jalankan `supabase/migrations/0002_rls.sql` (mengaktifkan RLS berbasis Clerk `auth.jwt()->>'sub'` di semua 11 tabel).
3. Opsional: jalankan `supabase/seed.sql` setelah mengganti `'user_demo_1'` dengan ID Clerk akun demo, atau login memakai akun demo lalu tekan tombol **Reset Data Demo** di `/settings`.

### B. Clerk Authentication (Backend / Masir atau Frontend / Farell)

Variabel yang diisi di `.env.local` dan Vercel:
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `CLERK_SECRET_KEY`
- `DEMO_USER_IDS` (ID Clerk akun demo, misal `user_2abc...,user_2def...`, dipisah koma untuk 2-3 akun cadangan juri)

Langkah sambungkan Clerk ke Supabase:
1. Di dashboard Clerk -> Integrations -> Supabase -> aktifkan integrasi Supabase.
2. Di dashboard Supabase -> Authentication -> Third-Party Auth -> tambahkan Clerk sesuai domain Clerk.
3. Buat 2-3 akun demo sintetis di Clerk, salin User ID-nya (`user_...`) ke `DEMO_USER_IDS`.

### C. Gemini API (AI Engineer / Salmin)

Variabel yang diisi di `.env.local` dan Vercel:
- `GEMINI_API_KEY` (dari Google AI Studio -> API Keys)
- `GEMINI_MODEL` (contoh: `gemini-2.5-flash`)
- `GEMINI_MODEL_FALLBACK` (contoh: `gemini-2.5-flash-lite`)

Lokasi kode AI bila Salmin ingin menyetel prompt atau perilaku model:
- `src/lib/agent/prompts.ts` (system prompt Bahasa Indonesia)
- `src/lib/llm/gemini.ts` (konfigurasi `@google/genai`, retry 429/5xx, dan deklarasi 10 alat)
- `src/lib/agent/loop.ts` (siklus pemanggilan alat dan fallback deterministik)
- `src/lib/agent/tools/*` (implementasi 10 alat yang sudah tersambung ke Dual-Mode Store)

### D. Vercel Cron Keepalive (Deploy)

Variabel yang diisi di Vercel:
- `CRON_SECRET` (string acak panjang, dipakai Vercel Cron saat memanggil `GET /api/cron/keepalive` setiap hari sesuai `vercel.json` agar Supabase Free tidak dijeda).
