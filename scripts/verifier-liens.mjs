// Checks that the source links the site cites still lead somewhere.
//
// A parameter can be perfectly valid while the page that backs it has moved: the
// Agirc-Arrco reorganised its site and two sources went to 404 without any test
// noticing, since the validity check only reads dates. This reads every URL in
// the files that cite sources and fails on the ones the server says are gone.
//
// Only 404 and 410 count as dead. Many official sites refuse automated
// requests (403, 429) or time out from a runner; that proves nothing about the
// page, so those are listed as "non vérifié" and never fail the run.
import { readFileSync } from 'node:fs';

const FICHIERS = [
  'src/components/Sources.tsx',
  'src/PageAcomptes.tsx',
  'src/lib/parametres2027.ts',
  'src/data/actualites.json',
  'src/data/barometreTjm.json',
];
const MORT = new Set([404, 410]);
const UA = 'Mozilla/5.0 (compatible; verification-des-sources)';

const urls = new Map();
for (const fichier of FICHIERS) {
  const texte = readFileSync(new URL(`../${fichier}`, import.meta.url), 'utf8');
  for (const m of texte.matchAll(/https?:\/\/[A-Za-z0-9./_%#=?&:+~-]+/g)) {
    const url = m[0].replace(/[.,;)]+$/, '');
    if (!urls.has(url)) urls.set(url, fichier);
  }
}

async function statut(url) {
  // The fragment never reaches the server.
  const cible = url.split('#')[0];
  try {
    const r = await fetch(cible, {
      redirect: 'follow',
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(20_000),
    });
    return r.status;
  } catch (erreur) {
    // A server that omits its intermediate certificate is rejected, and so is
    // never checked: say so rather than pass it for a working link. The
    // verification stays strict, a link check is no reason to relax it.
    return /CERT|SIGNATURE|SELF_SIGNED|ISSUER/.test(String(erreur.cause?.code ?? ''))
      ? 'certificat'
      : null;
  }
}

const resultats = await Promise.all(
  [...urls].map(async ([url, fichier]) => ({ url, fichier, code: await statut(url) })),
);
const morts = resultats.filter((r) => typeof r.code === 'number' && MORT.has(r.code));
const inconnus = resultats.filter(
  (r) => typeof r.code !== 'number' || (r.code >= 400 && !MORT.has(r.code)),
);

console.log(`${urls.size} liens contrôlés : ${morts.length} morts, ${inconnus.length} non vérifiés.`);
for (const r of inconnus) console.log(`  non vérifié (${r.code ?? 'réseau'}) ${r.url}`);
for (const r of morts) console.log(`Lien mort : ${r.code} ${r.url} (cité dans ${r.fichier})`);
process.exit(morts.length ? 1 : 0);
