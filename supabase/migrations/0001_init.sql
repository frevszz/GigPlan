-- GigPlan schema (PostgreSQL / Supabase with Clerk text user IDs)

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.profiles (
  id text primary key,
  nama text not null default '',
  tarif_per_jam bigint not null default 50000 check (tarif_per_jam > 0),
  jam_kerja_mulai text not null default '08:00' check (jam_kerja_mulai ~ '^\d{2}:\d{2}$'),
  jam_kerja_selesai text not null default '21:00' check (jam_kerja_selesai ~ '^\d{2}:\d{2}$'),
  max_jam_per_hari numeric(4,2) not null default 3.00 check (max_jam_per_hari > 0 and max_jam_per_hari <= 16),
  jeda_menit integer not null default 30 check (jeda_menit >= 0 and jeda_menit <= 240),
  persen_kilat integer not null default 25 check (persen_kilat >= 0 and persen_kilat <= 200),
  zona_waktu text not null default 'Asia/Jakarta',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (jam_kerja_selesai > jam_kerja_mulai)
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create table if not exists public.class_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  mata_kuliah text not null check (length(trim(mata_kuliah)) > 0),
  hari smallint not null check (hari between 0 and 6),
  jam_mulai text not null check (jam_mulai ~ '^\d{2}:\d{2}$'),
  jam_selesai text not null check (jam_selesai ~ '^\d{2}:\d{2}$'),
  tanggal_mulai_semester date not null,
  tanggal_selesai_semester date not null,
  created_at timestamptz not null default now(),
  check (jam_selesai > jam_mulai),
  check (tanggal_selesai_semester >= tanggal_mulai_semester)
);

create index if not exists idx_class_schedules_user_id
  on public.class_schedules (user_id);

create table if not exists public.blocked_dates (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  judul text not null check (length(trim(judul)) > 0),
  tipe text not null check (tipe in ('uts', 'uas', 'libur', 'lainnya')),
  tanggal_mulai date not null,
  tanggal_selesai date not null,
  faktor_kapasitas numeric(3,2) not null default 0.30 check (faktor_kapasitas >= 0 and faktor_kapasitas <= 1),
  created_at timestamptz not null default now(),
  check (tanggal_selesai >= tanggal_mulai)
);

create index if not exists idx_blocked_dates_user_range
  on public.blocked_dates (user_id, tanggal_mulai, tanggal_selesai);

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  klien text not null check (length(trim(klien)) > 0),
  kontak_klien text not null default '',
  judul text not null check (length(trim(judul)) > 0),
  status text not null default 'brief' check (status in ('brief', 'negosiasi', 'dikerjakan', 'selesai', 'ditolak')),
  brief_text text not null default '',
  brief_analysis jsonb,
  jam_estimasi numeric(6,2) check (jam_estimasi is null or jam_estimasi > 0),
  harga_min bigint check (harga_min is null or harga_min >= 0),
  harga_maks bigint check (harga_maks is null or harga_maks >= 0),
  harga_final bigint check (harga_final is null or harga_final >= 0),
  deadline_klien timestamptz,
  deadline_disepakati timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (harga_maks is null or harga_min is null or harga_maks >= harga_min)
);

drop trigger if exists trg_jobs_updated_at on public.jobs;
create trigger trg_jobs_updated_at
  before update on public.jobs
  for each row execute function public.set_updated_at();

create index if not exists idx_jobs_user_status
  on public.jobs (user_id, status);

create table if not exists public.job_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  job_id uuid not null references public.jobs(id) on delete cascade,
  mulai timestamptz not null,
  selesai timestamptz not null,
  status text not null default 'usulan' check (status in ('usulan', 'aktif', 'dibatalkan')),
  created_at timestamptz not null default now(),
  check (selesai > mulai)
);

create index if not exists idx_job_blocks_user_mulai
  on public.job_blocks (user_id, mulai);
create index if not exists idx_job_blocks_job_id
  on public.job_blocks (job_id);

create table if not exists public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  job_id uuid references public.jobs(id) on delete set null,
  input text not null,
  status text not null default 'berjalan' check (status in ('berjalan', 'menunggu_persetujuan', 'selesai', 'gagal')),
  error_message text,
  dibuat_pada timestamptz not null default now()
);

create index if not exists idx_agent_runs_user_dibuat
  on public.agent_runs (user_id, dibuat_pada desc);
create index if not exists idx_agent_runs_job_id
  on public.agent_runs (job_id);

create table if not exists public.agent_steps (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.agent_runs(id) on delete cascade,
  user_id text not null,
  nomor integer not null check (nomor > 0),
  nama_alat text not null,
  argumen jsonb not null default '{}'::jsonb,
  hasil jsonb,
  status text not null default 'berhasil' check (status in ('berhasil', 'gagal')),
  dibuat_pada timestamptz not null default now()
);

create index if not exists idx_agent_steps_run_nomor
  on public.agent_steps (run_id, nomor);
create index if not exists idx_agent_steps_user_id
  on public.agent_steps (user_id);

create table if not exists public.pending_actions (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.agent_runs(id) on delete cascade,
  user_id text not null,
  tipe_aksi text not null check (tipe_aksi in ('create_job', 'update_job', 'schedule_blocks', 'client_reply')),
  payload jsonb not null default '{}'::jsonb,
  pratinjau jsonb not null default '{}'::jsonb,
  status text not null default 'menunggu' check (status in ('menunggu', 'disetujui', 'ditolak', 'diubah')),
  alasan text,
  diputuskan_pada timestamptz,
  dibuat_pada timestamptz not null default now()
);

create index if not exists idx_pending_actions_user_status
  on public.pending_actions (user_id, status);
create index if not exists idx_pending_actions_run_id
  on public.pending_actions (run_id);

create table if not exists public.client_drafts (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  user_id text not null,
  isi text not null check (length(trim(isi)) > 0),
  status text not null default 'draf' check (status in ('draf', 'disetujui', 'terkirim_simulasi')),
  dibuat_pada timestamptz not null default now()
);

create index if not exists idx_client_drafts_job_id
  on public.client_drafts (job_id);
create index if not exists idx_client_drafts_user_id
  on public.client_drafts (user_id);

-- Ruang Agen chat threads & messages
create table if not exists public.chat_threads (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  job_id uuid references public.jobs(id) on delete set null,
  judul text not null check (length(trim(judul)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_chat_threads_updated_at on public.chat_threads;
create trigger trg_chat_threads_updated_at
  before update on public.chat_threads
  for each row execute function public.set_updated_at();

create index if not exists idx_chat_threads_user_updated
  on public.chat_threads (user_id, updated_at desc);
create index if not exists idx_chat_threads_job_id
  on public.chat_threads (job_id);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.chat_threads(id) on delete cascade,
  user_id text not null,
  run_id uuid references public.agent_runs(id) on delete set null,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_messages_thread_created
  on public.chat_messages (thread_id, created_at asc);
create index if not exists idx_chat_messages_user_id
  on public.chat_messages (user_id);
create index if not exists idx_chat_messages_run_id
  on public.chat_messages (run_id);
