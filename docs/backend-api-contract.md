# Kontrak Backend GigPlan

Dokumen integrasi antara Backend (Masir), Frontend (Farell), dan AI Engineer (Salmin).

## Format respons standar

Semua endpoint JSON memakai envelope seragam:

- Sukses (`200`, `201`): `{ "data": ..., "meta": { ... } }` (`meta` opsional).
- Gagal (`400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`):
  `{ "error": { "code": "...", "message": "...", "details": [...], "conflicts": [...] } }`.

Seluruh tipe TypeScript berada di `src/types/index.ts`.

## Daftar 20 endpoint API

| Method & Path | Fungsi |
|---------------|--------|
| `GET /api/health` | Cek status layanan dan mode integrasi (`supabase`, `clerk`, `gemini`). |
| `GET /api/dashboard` | Agregat kapasitas mingguan (Sen-Sab), kartu usulan menunggu, dan job aktif. |
| `GET /api/profile` | Ambil pengaturan user (otomatis membuat profil default bila belum ada). |
| `PUT /api/profile` | Ubah nama, tarif per jam, jam kerja, batas jam harian, jeda, persen kilat, zona waktu. |
| `GET /api/schedules` | Daftar jadwal kuliah mingguan. |
| `POST /api/schedules` | Tambah jadwal kuliah (`hari` 0=Minggu..6=Sabtu). |
| `PATCH /api/schedules/[id]` | Ubah jadwal kuliah. |
| `DELETE /api/schedules/[id]` | Hapus jadwal kuliah. |
| `GET /api/blocked-dates` | Daftar blok ujian (UTS/UAS) dan libur. |
| `POST /api/blocked-dates` | Tambah blok ujian/libur dengan `faktor_kapasitas` (`0`..`1`). |
| `PATCH /api/blocked-dates/[id]` | Ubah blok ujian/libur. |
| `DELETE /api/blocked-dates/[id]` | Hapus blok ujian/libur. |
| `GET /api/jobs` | Daftar job (dukung `?group=active\|completed` atau `?status=...`). |
| `POST /api/jobs` | Tambah job manual (`kontak_klien`, `brief_text`, dan `auto_schedule: true` untuk auto-slot kalender). |
| `GET /api/jobs/[id]` | Detail job + `job_blocks`, `client_drafts`, `agent_runs`, dan `pending_actions`. |
| `PATCH /api/jobs/[id]` | Ubah detail/status job (termasuk tandai `selesai` dan ubah `kontak_klien`). |
| `DELETE /api/jobs/[id]` | Hapus job. |
| `GET /api/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD` | Gabungan jadwal kuliah ter-ekspansi, ujian/libur, blok kerja aktif, dan blok usulan agen (`jenis: "usulan"`). |
| `GET /api/calendar/export?from=...&to=...` | Unduh berkas `.ics` (RFC 5545) berisi kuliah dan job aktif. |
| `GET /api/approvals?status=menunggu` | Daftar kartu usulan persetujuan. |
| `POST /api/approvals/[id]` | Putuskan usulan (`setuju` / `ubah` / `tolak`). Memvalidasi ulang bentrok jadwal sebelum menulis ke tabel inti. |
| `PATCH /api/drafts/[id]` | Edit isi draf atau tandai `status: "terkirim_simulasi"`. |
| `POST /api/agent/run` | Jalankan agen AI (Gemini `@google/genai` bila `GEMINI_API_KEY` terisi, atau pipeline deterministik 10 tools). |
| `GET /api/agent/runs/[id]` | Ambil status run, `agent_steps` (panel log), dan `pending_actions`. |
| `GET /api/agent/threads` | Daftar riwayat chat "Chat dan tugas" di Ruang Agen. |
| `POST /api/agent/threads` | Buat thread obrolan baru. |
| `GET /api/agent/threads/[id]` | Ambil pesan obrolan beserta seluruh `runs_by_id` (langkah alat & kartu persetujuan). |
| `DELETE /api/agent/threads/[id]` | Hapus riwayat obrolan (tidak menghapus job di Papan Job). |
| `POST /api/demo/reset` | Kembalikan data demo awal. |
| `GET /api/cron/keepalive` | Endpoint cron harian Vercel (butuh header `Authorization: Bearer <CRON_SECRET>`). |

Untuk langkah pengisian kunci API tim, lihat `docs/SETUP-API-KEYS.md`.
