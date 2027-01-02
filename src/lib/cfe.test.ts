import { describe, expect, it } from 'vitest';
import { calculerCfe, DEFAUTS_CFE, trancheBaseMinimum, type HypothesesCfe } from './cfe';

const cas = (modifs: Partial<HypothesesCfe>): HypothesesCfe => ({
  ...DEFAUTS_CFE,
  anneeCreation: 2024,
  tauxCommune: 25,
  ...modifs,
});

describe('CFE sur base minimum', () => {
  it('reprend les tranches 2027 de service-public', () => {
    expect(trancheBaseMinimum(10_000)).toEqual({ min: 254, max: 607 });
    expect(trancheBaseMinimum(10_001)).toEqual({ min: 254, max: 1_214 });
    expect(trancheBaseMinimum(100_000)).toEqual({ min: 254, max: 2_552 });
    expect(trancheBaseMinimum(117_000)).toEqual({ min: 254, max: 4_254 });
    expect(trancheBaseMinimum(400_000)).toEqual({ min: 254, max: 6_076 });
    expect(trancheBaseMinimum(2_000_000)).toEqual({ min: 254, max: 7_901 });
  });

  it("exonère l'année de création, puis divise la base par deux l'année suivante", () => {
    const r = calculerCfe(cas({ chiffreAffaires: 117_000 }));
    expect(r.annees.map((a) => a.annee)).toEqual([2024, 2025, 2026]);
    expect(r.annees[0]).toMatchObject({ exoneration: 'creation', total: 0 });
    expect(r.annees[1].base).toBe(4_254 / 2);
    expect(r.annees[2].base).toBe(4_254);
    expect(r.premiereAnneeDue).toBe(2025);
  });

  it('calcule la cotisation, la taxe CCI et les frais de gestion', () => {
    // €4,254 × 25% = €1,063.50; CCI 1.12% of the base = €47.64; then management
    // fees of 3% on the first and 9% on the second.
    const pleine = calculerCfe(cas({ chiffreAffaires: 117_000 })).annees[2];
    expect(pleine.cfe).toBeCloseTo(1_063.5, 6);
    expect(pleine.taxeAdditionnelle).toBeCloseTo(47.6448, 4);
    expect(pleine.total).toBeCloseTo(1_063.5 * 1.03 + 47.6448 * 1.09, 4);
    const horsCci = calculerCfe(cas({ chiffreAffaires: 117_000, ressortissantCci: false }));
    expect(horsCci.annees[2].taxeAdditionnelle).toBe(0);
  });

  it('retient la base votée par la commune, bornée à la fourchette légale', () => {
    expect(calculerCfe(cas({ chiffreAffaires: 50_000, baseCommune: 1_500 })).baseRetenue).toBe(1_500);
    expect(calculerCfe(cas({ chiffreAffaires: 50_000, baseCommune: 9_999 })).baseRetenue).toBe(2_552);
    expect(calculerCfe(cas({ chiffreAffaires: 50_000, baseCommune: 100 })).baseRetenue).toBe(254);
    // Unknown: the ceiling of the range, the cautious reading.
    expect(calculerCfe(cas({ chiffreAffaires: 50_000, baseCommune: 0 })).baseRetenue).toBe(2_552);
  });

  it("n'est jamais due sous 5 000 € de chiffre d'affaires", () => {
    const r = calculerCfe(cas({ chiffreAffaires: 5_000 }));
    expect(r.premiereAnneeDue).toBeNull();
    expect(r.annees.every((a) => a.total === 0)).toBe(true);
    expect(r.annees[2].exoneration).toBe('chiffreAffaires');
  });

  it('ne chiffre rien tant que le taux de la commune manque', () => {
    const r = calculerCfe(cas({ chiffreAffaires: 117_000, tauxCommune: 0 }));
    expect(r.annees[2].cfe).toBe(0);
    expect(r.premiereAnneeDue).toBe(2025);
  });
});
