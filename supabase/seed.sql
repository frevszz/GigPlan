-- Synthetic demo seed data (no real personal data), aligned with Figma & demo scenario.
-- Replace 'user_demo_1' with the actual Clerk user ID, or call POST /api/demo/reset.

do $$
declare
  demo_user text := 'user_demo_1';
  kopi_job_id uuid := '11111111-1111-4111-8111-111111111101';
  batik_job_id uuid := '11111111-1111-4111-8111-111111111102';
  bem_job_id uuid := '11111111-1111-4111-8111-111111111103';
  sinar_job_id uuid := '11111111-1111-4111-8111-111111111104';
  done_job_1 uuid := '11111111-1111-4111-8111-111111111105';
  done_job_2 uuid := '11111111-1111-4111-8111-111111111106';
  demo_run_id uuid := '22222222-2222-4222-8222-222222222201';
  demo_thread_id uuid := '33333333-3333-4333-8333-333333333301';
begin
  delete from public.chat_messages where user_id = demo_user;
  delete from public.chat_threads where user_id = demo_user;
  delete from public.client_drafts where user_id = demo_user;
  delete from public.pending_actions where user_id = demo_user;
  delete from public.agent_steps where user_id = demo_user;
  delete from public.agent_runs where user_id = demo_user;
  delete from public.job_blocks where user_id = demo_user;
  delete from public.jobs where user_id = demo_user;
  delete from public.blocked_dates where user_id = demo_user;
  delete from public.class_schedules where user_id = demo_user;

  insert into public.profiles (
    id, nama, tarif_per_jam, jam_kerja_mulai, jam_kerja_selesai,
    max_jam_per_hari, jeda_menit, persen_kilat, zona_waktu
  ) values (
    demo_user, 'Rani Prameswari', 50000, '08:00', '21:00',
    3.00, 30, 25, 'Asia/Jakarta'
  )
  on conflict (id) do update set
    nama = excluded.nama,
    tarif_per_jam = excluded.tarif_per_jam,
    jam_kerja_mulai = excluded.jam_kerja_mulai,
    jam_kerja_selesai = excluded.jam_kerja_selesai,
    max_jam_per_hari = excluded.max_jam_per_hari,
    jeda_menit = excluded.jeda_menit,
    persen_kilat = excluded.persen_kilat,
    zona_waktu = excluded.zona_waktu;

  insert into public.class_schedules (
    user_id, mata_kuliah, hari, jam_mulai, jam_selesai,
    tanggal_mulai_semester, tanggal_selesai_semester
  ) values
    (demo_user, 'Basis Data', 1, '08:00', '10:00', '2026-09-01', '2027-03-31'),
    (demo_user, 'Pemrograman Web', 2, '10:00', '12:00', '2026-09-01', '2027-03-31'),
    (demo_user, 'Desain Antarmuka', 3, '09:00', '11:00', '2026-09-01', '2027-03-31'),
    (demo_user, 'Basis Data', 4, '08:00', '10:00', '2026-09-01', '2027-03-31'),
    (demo_user, 'Statistik', 5, '13:00', '15:00', '2026-09-01', '2027-03-31');

  insert into public.blocked_dates (
    user_id, judul, tipe, tanggal_mulai, tanggal_selesai, faktor_kapasitas
  ) values
    (demo_user, 'Masa UAS - kapasitas ditutup', 'uas', '2027-01-04', '2027-01-06', 0.00),
    (demo_user, 'Minggu UTS Persiapan', 'uts', '2027-01-11', '2027-01-13', 0.30);

  insert into public.jobs (
    id, user_id, klien, kontak_klien, judul, status, brief_text,
    jam_estimasi, harga_min, harga_maks, harga_final,
    deadline_klien, deadline_disepakati
  ) values
    (
      kopi_job_id, demo_user, 'Kopi Senja (Nadia)', '+62 812-0000-0101',
      'Landing page Kopi Senja', 'negosiasi',
      'Bikin landing page buat brand kopi lokal. Ada halaman menu, galeri foto, sama form kontak. Yang penting keliatan modern dan cepat jadi, minggu depan butuh buat launching.',
      14, 840000, 1050000, null,
      '2027-01-06T17:00:00+07:00', '2027-01-14T17:00:00+07:00'
    ),
    (
      batik_job_id, demo_user, 'Batik Laras', '+62 812-0000-0102',
      'Redesign katalog UMKM', 'dikerjakan',
      'Redesign katalog produk batik untuk web UMKM termasuk 20 kartu produk dan filter kategori.',
      12, 1000000, 1250000, 1250000,
      '2027-01-10T17:00:00+07:00', '2027-01-10T17:00:00+07:00'
    ),
    (
      bem_job_id, demo_user, 'BEM Fakultas Ilmu Komputer', '+62 812-0000-0103',
      'Poster event kampus', 'negosiasi',
      'Desain poster A3 dan ukuran story Instagram untuk seminar teknologi kampus.',
      6, 400000, 500000, null,
      '2027-01-15T17:00:00+07:00', null
    ),
    (
      sinar_job_id, demo_user, 'CV Sinar Abadi', '+62 812-0000-0104',
      'Company profile CV Sinar Abadi', 'brief',
      'Website company profile 5 halaman untuk distributor bahan bangunan.',
      20, 1400000, 1750000, null,
      '2027-01-22T17:00:00+07:00', null
    ),
    (
      done_job_1, demo_user, 'Kawan Rasa', '+62 812-0000-0105',
      'Desain menu digital', 'selesai',
      'Menu digital interaktif untuk QR meja kafe.',
      8, 600000, 750000, 700000,
      '2026-12-28T17:00:00+07:00', '2026-12-28T17:00:00+07:00'
    ),
    (
      done_job_2, demo_user, 'Studio Awan', '+62 812-0000-0106',
      'Identitas visual', 'selesai',
      'Logo utama, panduan warna, dan template media sosial.',
      12, 850000, 1050000, 950000,
      '2026-12-22T17:00:00+07:00', '2026-12-22T17:00:00+07:00'
    );

  insert into public.job_blocks (user_id, job_id, mulai, selesai, status) values
    (demo_user, batik_job_id, '2027-01-09T13:00:00+07:00', '2027-01-09T16:00:00+07:00', 'aktif');

  insert into public.agent_runs (id, user_id, job_id, input, status) values
    (demo_run_id, demo_user, kopi_job_id, 'Proses brief Landing page Kopi Senja', 'menunggu_persetujuan');

  insert into public.pending_actions (run_id, user_id, tipe_aksi, payload, pratinjau, status) values
    (
      demo_run_id,
      demo_user,
      'schedule_blocks',
      jsonb_build_object(
        'job_id', kopi_job_id,
        'blok', jsonb_build_array(
          jsonb_build_object('mulai', '2027-01-07T10:30:00+07:00', 'selesai', '2027-01-07T13:30:00+07:00'),
          jsonb_build_object('mulai', '2027-01-08T15:30:00+07:00', 'selesai', '2027-01-08T18:30:00+07:00')
        )
      ),
      jsonb_build_object(
        'job_id', kopi_job_id,
        'judul_job', 'Landing page Kopi Senja',
        'sebelum', jsonb_build_array(),
        'sesudah', jsonb_build_array(
          jsonb_build_object('mulai', '2027-01-07T10:30:00+07:00', 'selesai', '2027-01-07T13:30:00+07:00'),
          jsonb_build_object('mulai', '2027-01-08T15:30:00+07:00', 'selesai', '2027-01-08T18:30:00+07:00')
        ),
        'ada_bentrok', false
      ),
      'menunggu'
    );

  insert into public.chat_threads (id, user_id, job_id, judul) values
    (demo_thread_id, demo_user, kopi_job_id, 'Landing page Kopi Senja');

  insert into public.chat_messages (thread_id, user_id, run_id, role, content) values
    (demo_thread_id, demo_user, demo_run_id, 'user', 'Bikin landing page buat brand kopi lokal. Ada halaman menu, galeri foto, sama form kontak. Minggu depan butuh buat launching.'),
    (demo_thread_id, demo_user, demo_run_id, 'assistant', 'Brief Kopi Senja sudah dianalisis (estimasi 14 jam, kompleksitas 3/5, kisaran Rp840.000-Rp1.050.000). Deadline awal bentrok Masa UAS, jadi saya siapkan usulan blok kerja mulai Kamis serta draf pertanyaan balik. Silakan tinjau kartu persetujuan di bawah.');
end $$;
