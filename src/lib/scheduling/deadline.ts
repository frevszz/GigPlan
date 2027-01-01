import type { DeadlineAlternative, DeadlineEvaluation } from "@/types";

export interface EvaluateDeadlineInput {
  deadline_klien: string;
  tanggal_selesai_tercepat: string | null;
  harga_maks: number;
  persen_kilat: number;
}

export function evaluateDeadline(
  input: EvaluateDeadlineInput,
): DeadlineEvaluation {
  const {
    deadline_klien,
    tanggal_selesai_tercepat,
    harga_maks,
    persen_kilat,
  } = input;

  const clientMs = new Date(deadline_klien).getTime();
  const earliestMs = tanggal_selesai_tercepat
    ? new Date(tanggal_selesai_tercepat).getTime()
    : Number.POSITIVE_INFINITY;

  const muat = earliestMs <= clientMs;
  const selisih_jam = Number.isFinite(earliestMs)
    ? Number(((earliestMs - clientMs) / 3_600_000).toFixed(2))
    : Number.POSITIVE_INFINITY;

  if (muat) {
    return {
      muat: true,
      deadline_klien,
      tanggal_selesai_tercepat,
      selisih_jam,
      alternatif: [],
    };
  }

  const hargaKilat = Math.round(harga_maks * (1 + persen_kilat / 100));
  const alternatif: DeadlineAlternative[] = [
    {
      opsi: "geser_deadline",
      judul: "Usulkan pergeseran deadline",
      alasan: tanggal_selesai_tercepat
        ? `Kapasitas jadwal kuliah dan job aktif memungkinkan selesai paling cepat pada ${tanggal_selesai_tercepat}.`
        : "Slot kosong pada rentang saat ini belum mencukupi; perlu memperpanjang rentang pengerjaan.",
      deadline_usulan: tanggal_selesai_tercepat ?? undefined,
    },
    {
      opsi: "biaya_kilat",
      judul: `Terima dengan biaya kilat (+${persen_kilat}%)`,
      alasan:
        "Memenuhi deadline klien memerlukan pemadatan jadwal di luar batas kerja normal sehingga dikenakan penyesuaian biaya kilat.",
      harga_usulan: hargaKilat,
    },
    {
      opsi: "tolak",
      judul: "Tolak job secara sopan",
      alasan:
        "Jadwal kuliah, ujian, atau job aktif terlalu padat sehingga berisiko terlambat atau mengganggu akademik.",
    },
  ];

  return {
    muat: false,
    deadline_klien,
    tanggal_selesai_tercepat,
    selisih_jam,
    alternatif,
  };
}
