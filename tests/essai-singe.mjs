// Un singe sur le téléphone : des centaines d'appuis au hasard, des « Retour », des photos, des coupures de
// Wi-Fi. Aucune erreur ne doit apparaître, et une photo doit toujours pouvoir partir à la fin.
//
//   node tests/essai-singe.mjs <photo.jpg> <dossier de sortie> [nombre de gestes] [graine]

import assert from 'node:assert/strict';

import { hasard } from '../public/commun/hasard.mjs';
import { Parcours, attendreResultat } from './parcours.mjs';

const [photo, sortie, gestes = '300', graine = String(Date.now() % 100_000)] = process.argv.slice(2);
const tirage = hasard(Number(graine));
const parcours = await Parcours.ouvrir({ sortie });
const { soiree } = parcours;
await soiree.regler('invites', true);
await soiree.regler('validation', true);
await soiree.regler('souvenir', true);

const RESEAU = '**/api/t/**';
const BOUTONS = 'main:not([hidden]) :is(button:not([disabled]), a[download])';
let coupe = false;

async function toucherUnBouton(page) {
  const boutons = await page.locator(BOUTONS).all();
  if (boutons.length === 0) return 'rien';
  const bouton = boutons[Math.floor(tirage() * boutons.length)];
  const nom = await bouton.textContent({ timeout: 500 }).catch(() => '?');
  await bouton.click({ timeout: 900, noWaitAfter: true }).catch(() => {});
  return nom.trim();
}

async function toucherLaPhoto(page) {
  const cadre = await page
    .locator('#toile')
    .boundingBox({ timeout: 300 })
    .catch(() => null);
  if (!cadre) return 'photo absente';
  await page.touchscreen.tap(cadre.x + tirage() * cadre.width, cadre.y + tirage() * cadre.height);
  return 'photo';
}

async function couperOuRetablir(page) {
  coupe = !coupe;
  if (coupe) await page.route(RESEAU, (route) => route.abort());
  else await page.unroute(RESEAU);
  return coupe ? 'Wi-Fi coupé' : 'Wi-Fi rétabli';
}

const GESTES = [
  [0.68, toucherUnBouton],
  [0.8, toucherLaPhoto],
  [0.9, async (page) => (await page.setInputFiles('#appareil', photo), 'nouvelle photo')],
  [0.95, async (page) => (await page.evaluate(() => history.state?.etape && history.back()), 'retour')],
  [0.98, couperOuRetablir],
  [1, async () => (await soiree.envoyer({ code: soiree.application.reglages.codeInvite }), 'invité')],
];

try {
  const page = await parcours.telephone();
  const trace = [];
  for (let i = 0; i < Number(gestes); i++) {
    const sort = tirage();
    const [, geste] = GESTES.find(([seuil]) => sort <= seuil);
    trace.push(await geste(page));
    await page.waitForTimeout(tirage() * 250);
    assert.deepEqual(parcours.erreurs, [], `après : ${trace.slice(-12).join(' › ')}`);
  }
  if (coupe) await couperOuRetablir(page);
  await page.evaluate(() => history.state?.etape && history.back());
  await parcours.photographier(page, photo);
  await page.click('#envoyer');
  await attendreResultat(page);
  assert.ok((await soiree.liste()).photos.length > 0);
} finally {
  console.log(`graine ${graine}`);
  await parcours.finir();
}
console.log(`bon : ${gestes} gestes au hasard, aucune erreur, et la photo part toujours`);
