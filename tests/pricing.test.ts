import { describe, expect, it } from "vitest";
import { estimatePrice } from "@/lib/pricing/estimate";

describe("estimatePrice", () => {
  it("computes base range matching the GigPlan specification example", () => {
    const result = estimatePrice({
      jam_estimasi: 14,
      tarif_per_jam: 50000,
      kompleksitas: 3,
      persen_kilat: 30,
      kilat: false,
    });

    expect(result.faktor_kompleksitas).toBe(1.2);
    expect(result.harga_dasar).toBe(840000);
    expect(result.harga_min).toBe(840000);
    expect(result.harga_maks).toBe(1050000);
    expect(result.harga_kilat).toBeNull();
    expect(result.revisi_termasuk).toBe(2);
    expect(result.asumsi.length).toBeGreaterThanOrEqual(3);
  });

  it("applies rush fee when kilat is true", () => {
    const result = estimatePrice({
      jam_estimasi: 14,
      tarif_per_jam: 50000,
      kompleksitas: 3,
      persen_kilat: 30,
      kilat: true,
    });

    expect(result.biaya_kilat_aktif).toBe(true);
    expect(result.harga_kilat).toBe(1365000);
  });

  it("maps complexity 1 to 1.0 and complexity 5 to 1.5", () => {
    const simple = estimatePrice({
      jam_estimasi: 10,
      tarif_per_jam: 50000,
      kompleksitas: 1,
      persen_kilat: 25,
    });
    const hard = estimatePrice({
      jam_estimasi: 10,
      tarif_per_jam: 50000,
      kompleksitas: 5,
      persen_kilat: 25,
    });

    expect(simple.harga_dasar).toBe(500000);
    expect(hard.harga_dasar).toBe(750000);
  });

  it("adds extra revision reserve above 2 included revisions", () => {
    const base = estimatePrice({
      jam_estimasi: 10,
      tarif_per_jam: 50000,
      kompleksitas: 1,
      persen_kilat: 20,
      revisi_termasuk: 2,
    });
    const extra = estimatePrice({
      jam_estimasi: 10,
      tarif_per_jam: 50000,
      kompleksitas: 1,
      persen_kilat: 20,
      revisi_termasuk: 4,
    });

    expect(extra.harga_maks).toBeGreaterThan(base.harga_maks);
    expect(extra.harga_maks).toBe(725000);
  });

  it("throws on non-positive hours or hourly rate", () => {
    expect(() =>
      estimatePrice({
        jam_estimasi: 0,
        tarif_per_jam: 50000,
        kompleksitas: 2,
        persen_kilat: 20,
      }),
    ).toThrow();

    expect(() =>
      estimatePrice({
        jam_estimasi: 5,
        tarif_per_jam: -1000,
        kompleksitas: 2,
        persen_kilat: 20,
      }),
    ).toThrow();
  });
});
