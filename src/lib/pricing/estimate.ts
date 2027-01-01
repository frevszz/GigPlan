import type { PriceEstimateResult } from "@/types";

const COMPLEXITY_FACTORS: Record<1 | 2 | 3 | 4 | 5, number> = {
  1: 1.0,
  2: 1.1,
  3: 1.2,
  4: 1.35,
  5: 1.5,
};

const INCLUDED_BASE_REVISIONS = 2;
const BASE_REVISION_MULTIPLIER = 1.25;
const EXTRA_REVISION_RATE = 0.1;

export interface EstimatePriceInput {
  jam_estimasi: number;
  tarif_per_jam: number;
  kompleksitas: 1 | 2 | 3 | 4 | 5;
  persen_kilat: number;
  revisi_termasuk?: number;
  kilat?: boolean;
}

function formatRupiah(amount: number): string {
  return `Rp${Math.round(amount).toLocaleString("id-ID")}`;
}

export function estimatePrice(input: EstimatePriceInput): PriceEstimateResult {
  const {
    jam_estimasi,
    tarif_per_jam,
    kompleksitas,
    persen_kilat,
    revisi_termasuk = INCLUDED_BASE_REVISIONS,
    kilat = false,
  } = input;

  if (!Number.isFinite(jam_estimasi) || jam_estimasi <= 0) {
    throw new Error("jam_estimasi harus lebih besar dari 0");
  }
  if (!Number.isFinite(tarif_per_jam) || tarif_per_jam <= 0) {
    throw new Error("tarif_per_jam harus lebih besar dari 0");
  }
  const faktor = COMPLEXITY_FACTORS[kompleksitas];
  if (!faktor) {
    throw new Error("kompleksitas harus bernilai 1 sampai 5");
  }
  if (!Number.isFinite(persen_kilat) || persen_kilat < 0) {
    throw new Error("persen_kilat tidak boleh negatif");
  }
  if (!Number.isInteger(revisi_termasuk) || revisi_termasuk < 0) {
    throw new Error("revisi_termasuk harus bilangan bulat tidak negatif");
  }

  const harga_dasar = Math.round(jam_estimasi * tarif_per_jam * faktor);
  const extraRevisions = Math.max(0, revisi_termasuk - INCLUDED_BASE_REVISIONS);
  const revisionMultiplier =
    BASE_REVISION_MULTIPLIER + extraRevisions * EXTRA_REVISION_RATE;

  const harga_min = harga_dasar;
  const harga_maks = Math.round(harga_dasar * revisionMultiplier);
  const harga_kilat = kilat
    ? Math.round(harga_maks * (1 + persen_kilat / 100))
    : null;

  const asumsi: string[] = [
    `Tarif dasar ${formatRupiah(tarif_per_jam)}/jam untuk estimasi ${jam_estimasi} jam.`,
    `Faktor kompleksitas level ${kompleksitas} (${faktor}x).`,
    revisi_termasuk <= INCLUDED_BASE_REVISIONS
      ? `Termasuk maksimal ${revisi_termasuk} kali revisi (cadangan 25% pada batas atas); revisi tambahan dihitung terpisah.`
      : `Termasuk ${revisi_termasuk} kali revisi (+${extraRevisions * 10}% untuk ${extraRevisions} revisi ekstra di atas batas standar 2 revisi).`,
  ];

  if (kilat && harga_kilat !== null) {
    asumsi.push(
      `Biaya kilat +${persen_kilat}% diterapkan karena deadline klien lebih cepat dari kapasitas normal.`,
    );
  }

  return {
    jam_estimasi,
    tarif_per_jam,
    kompleksitas,
    faktor_kompleksitas: faktor,
    revisi_termasuk,
    harga_dasar,
    harga_min,
    harga_maks,
    biaya_kilat_aktif: kilat,
    persen_kilat,
    harga_kilat,
    asumsi,
  };
}
