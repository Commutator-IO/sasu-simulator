import { describe, expect, it } from 'vitest';
import { calculerCfe, DEFAUTS_CFE } from './cfe';
import * as P from './parametres2027';
import { decoderCfe, encoderCfe, fusionnerCfe } from './urlCfe';
import { decoderAcomptes } from './urlAcomptes';
import { DEFAUTS_ACOMPTES } from './acomptes';

describe('CFE dans l’adresse', () => {
  it('n’écrit rien pour les valeurs par défaut', () => {
    expect(encoderCfe(DEFAUTS_CFE).toString()).toBe('');
  });

  it('fait l’aller-retour et partage la page avec les acomptes', () => {
    const h = { ...DEFAUTS_CFE, tauxCommune: 26.45, anneeCreation: 2025, ressortissantCci: false };
    const requete = fusionnerCfe('?previsionnel=60000', h);
    expect(decoderCfe(requete)).toEqual(h);
    // The instalments decoder still reads its own key and ignores the others.
    expect(decoderAcomptes(requete, DEFAUTS_ACOMPTES).beneficePrevisionnel).toBe(60_000);
  });

  it('chiffre encore l’année courante pour un lien antérieur au passage d’année', () => {
    const h = decoderCfe('?cfeCreation=2024&cfeCa=117000&cfeTaux=25');
    expect(h.anneeCreation).toBe(P.ANNEE - 2);
    const courante = calculerCfe(h).annees.find((a) => a.annee === P.ANNEE);
    expect(courante?.total).toBeGreaterThan(0);
    expect(courante?.base).toBe(calculerCfe(h).baseRetenue);
  });

  it('borne les valeurs lues', () => {
    expect(decoderCfe('?cfeTaux=250&cfeCa=-5').tauxCommune).toBe(100);
    expect(decoderCfe('?cfeTaux=250&cfeCa=-5').chiffreAffaires).toBe(0);
  });
});
