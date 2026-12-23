// L'affiche de la soirée : sa disposition, ses mots, et ce que le PC en garde. « Retirer » efface vraiment, affiche comprise.

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { composer, disposer } from '../public/ecran/affiche/disposition.mjs';
import { heures, jours, textesDeLAffiche } from '../public/ecran/affiche/mots.mjs';
import { ECRAN, JPEG, PNG, Soiree, nouvelleCle } from './aides.mjs';

const ZONE = { x: 160, y: 640, largeur: 4641, hauteur: 2708, ecart: 84 };
const le = (...morceaux) => new Date(...morceaux).getTime();
const presque = (a, b) => Math.abs(a - b) < 1e-6;

test('chaque photo garde ses proportions, entière, dans la zone, sans en chevaucher une autre', () => {
  for (const nombre of [1, 2, 3, 7, 24, 60, 200]) {
    const rapports = Array.from({ length: nombre }, (_, i) => [0.75, 1.333, 1.5, 0.5625][i % 4]);
    const places = disposer(rapports, ZONE);
    assert.equal(places.length, nombre);
    for (const [i, { x, y, largeur, hauteur }] of places.entries()) {
      assert.ok(presque(largeur / hauteur, rapports[i]), `${nombre} : proportions`);
      assert.ok(x >= ZONE.x - 1e-6 && x + largeur <= ZONE.x + ZONE.largeur + 1e-6, `${nombre} : en largeur`);
      assert.ok(y >= ZONE.y - 1e-6 && y + hauteur <= ZONE.y + ZONE.hauteur + 1e-6, `${nombre} : en hauteur`);
    }
    const chevauchent = (a, b) =>
      a.x < b.x + b.largeur && b.x < a.x + a.largeur && a.y < b.y + b.hauteur && b.y < a.y + a.hauteur;
    assert.ok(
      !places.some((a, i) => places.slice(i + 1).some((b) => chevauchent(a, b))),
      `${nombre} : à part`,
    );
  }
  assert.deepEqual(disposer([], ZONE), []);
});

test('les photos remplissent bien l’affiche, sans rangée vide', () => {
  const rapports = Array.from({ length: 24 }, (_, i) => (i % 3 ? 1.333 : 0.75));
  const places = disposer(rapports, ZONE);
  const surface = places.reduce((total, { largeur, hauteur }) => total + largeur * hauteur, 0);
  assert.ok(surface / (ZONE.largeur * ZONE.hauteur) > 0.75);
});

test('le bilan dit les heures, et l’affiche le jour de la soirée, même passé minuit', () => {
  assert.equal(heures([]), '');
  assert.equal(heures([le(2026, 11, 24, 20, 12)]), 'à 20 h 12');
  assert.equal(
    heures([le(2026, 11, 24, 22), le(2026, 11, 24, 20, 12), le(2026, 11, 25, 0, 47)]),
    'de 20 h 12 à 0 h 47',
  );
  assert.equal(heures([le(2026, 11, 24, 20), le(2026, 11, 31, 23)]), 'du 24 décembre au 31 décembre');
  assert.equal(jours([le(2026, 11, 31, 21), le(2027, 0, 1, 1, 5)]), '31 décembre 2026');
  assert.equal(jours([le(2027, 0, 1, 12)]), '1er janvier 2027');
  assert.equal(jours([le(2026, 11, 24, 20), le(2027, 0, 2, 18)]), 'du 24 décembre 2026 au 2 janvier 2027');
});

test('le titre de l’affiche : le petit mot de la soirée, sinon le souhait de la fête', () => {
  const photos = [{ date: le(2026, 11, 24, 20) }, { date: le(2026, 11, 24, 21) }];
  assert.deepEqual(textesDeLAffiche(photos, { message: 'Chez Mamie', fete: 'noel' }), {
    titre: 'Chez Mamie',
    sousTitre: '24 décembre 2026 · 2 photos',
  });
  assert.equal(textesDeLAffiche(photos, { message: '', fete: 'jour-de-l-an' }).titre, 'Bonne année');
});

let soiree;

beforeEach(async () => {
  soiree = new Soiree();
  await soiree.demarrer();
});
afterEach(() => soiree.finir());

const affiches = () => path.join(soiree.dossier, 'photos', 'Affiches');
const lesAffiches = () => fs.readdir(affiches()).catch(() => []);
const deposer = (ids, corps = JPEG, entetes = ECRAN) =>
  soiree.pc(`/api/ecran/affiche?photos=${ids.join(',')}`, { method: 'POST', body: corps, headers: entetes });

async function deuxPhotos() {
  const cles = [nouvelleCle(), nouvelleCle()];
  for (const cle of cles) assert.equal((await soiree.envoyer({ cle })).status, 201);
  const { photos } = await soiree.liste();
  return { cles, ids: photos.map(({ id }) => id) };
}

test('l’affiche rejoint les photos, dans « Affiches », sans entrer dans le diaporama', async () => {
  const { ids } = await deuxPhotos();
  assert.equal((await deposer(ids)).status, 200);
  assert.deepEqual(await lesAffiches(), [`affiche_${new Date().toLocaleDateString('sv')}.jpg`]);
  assert.equal((await soiree.liste()).photos.length, 2, 'le diaporama ne la montre pas');
  assert.equal((await deposer(ids)).status, 200, 'la refaire la remplace');
  assert.equal((await lesAffiches()).length, 1);
});

test('une photo retirée efface l’affiche, depuis le PC comme depuis le téléphone', async () => {
  const { cles, ids } = await deuxPhotos();
  await deposer(ids);
  await soiree.pc(`/api/ecran/photos/${ids[0]}`, { method: 'DELETE', headers: ECRAN });
  assert.deepEqual(await lesAffiches(), []);
  await deposer([ids[1]]);
  assert.equal((await soiree.retirer(cles[1])).status, 200);
  assert.deepEqual(await lesAffiches(), []);
});

test('une affiche faite avec une photo retirée entre-temps n’est pas gardée', async () => {
  const { ids } = await deuxPhotos();
  await soiree.pc(`/api/ecran/photos/${ids[0]}`, { method: 'DELETE', headers: ECRAN });
  assert.equal((await deposer(ids)).status, 409);
  assert.deepEqual(await lesAffiches(), []);
});

test('seul l’écran du PC dépose une affiche, et seulement un JPEG complet', async () => {
  const { ids } = await deuxPhotos();
  assert.equal((await deposer(ids, PNG)).status, 415);
  assert.equal((await deposer(ids, JPEG, {})).status, 403, 'sans l’en-tête de l’écran');
  assert.equal((await deposer(['pas-une-photo'])).status, 400);
  const ailleurs = await soiree.ailleurs(`/api/ecran/affiche?photos=${ids.join(',')}`, {
    method: 'POST',
    body: JPEG,
    headers: ECRAN,
  });
  assert.equal(ailleurs.status, 403, 'pas depuis un téléphone');
  assert.deepEqual(await lesAffiches(), []);
});

test('tout effacer emporte aussi les affiches, sans laisser de dossier derrière', async () => {
  const { ids } = await deuxPhotos();
  await deposer(ids);
  const reponse = await soiree.pc('/api/ecran/tout-effacer', { method: 'POST', headers: ECRAN });
  assert.deepEqual(await reponse.json(), { ok: true, restantes: 0 });
  assert.deepEqual(await lesAffiches(), []);
});

test('les titres, puis les photos, centrés ensemble sur la feuille', () => {
  const feuille = { largeur: 4961, hauteur: 3508, marge: 230, titres: 620 };
  for (const nombre of [1, 9, 80]) {
    const { titres, places } = composer(Array(nombre).fill(1.333), feuille);
    const haut = Math.min(...places.map(({ y }) => y));
    const bas = Math.max(...places.map(({ y, hauteur }) => y + hauteur));
    assert.ok(presque(haut, titres + feuille.titres), `${nombre} : les photos suivent les titres`);
    assert.ok(presque(titres, feuille.hauteur - bas), `${nombre} : autant de place en haut qu'en bas`);
    assert.ok(titres >= feuille.marge - 1e-6, `${nombre} : dans la marge`);
  }
});

/** Un autre programme tient l'affiche : on ne peut plus rien effacer dans son dossier. */
const tenir = (tenue) => fs.chmod(affiches(), tenue ? 0o555 : 0o755);
// Windows laisse vider un dossier en lecture seule : la simulation n'y tient pas, la logique est la même partout.
const SIMULABLE = {
  skip: process.platform === 'win32' && 'un dossier en lecture seule ne protège rien sous Windows',
};

test(
  'une affiche tenue par un autre programme s’efface au passage suivant, sans bloquer le retrait',
  SIMULABLE,
  async () => {
    const { ids } = await deuxPhotos();
    await deposer(ids);
    await tenir(true);
    const reponse = await soiree.pc(`/api/ecran/photos/${ids[0]}`, { method: 'DELETE', headers: ECRAN });
    assert.equal(reponse.status, 200);
    assert.equal((await soiree.liste()).photos.length, 1, 'la photo est retirée');
    assert.equal((await lesAffiches()).length, 1, 'l’affiche, tenue, attend');
    await tenir(false);
    await soiree.liste(); // l'écran relit la liste chaque seconde
    assert.deepEqual(await lesAffiches(), []);
  },
);

test('une affiche tenue n’arrête pas « tout effacer », qui dit ce qui reste', SIMULABLE, async () => {
  const { ids } = await deuxPhotos();
  await deposer(ids);
  await tenir(true);
  const reponse = await soiree.pc('/api/ecran/tout-effacer', { method: 'POST', headers: ECRAN });
  const { ok, restantes } = await reponse.json();
  assert.equal(ok, false);
  assert.ok(restantes >= 1);
  assert.equal((await soiree.liste()).photos.length, 0, 'les photos, elles, sont effacées');
  await tenir(false);
  await soiree.liste();
  assert.deepEqual(await lesAffiches(), []);
});

test('une affiche montre au plus trois cents photos : au-delà, le PC la refuse', async () => {
  const trop = Array.from({ length: 301 }, (_, i) => i.toString(16).padStart(16, '0'));
  assert.equal((await deposer(trop)).status, 400);
});

test('nombreuses, les photos se serrent : l’écart et le liseré suivent leur taille', () => {
  const feuille = { largeur: 4961, hauteur: 3508, marge: 230, titres: 620 };
  const ecartDe = (nombre) => {
    const { places, bord } = composer(Array(nombre).fill(1.333), feuille);
    const [a, b] = places;
    return { ecart: b.x - (a.x + a.largeur), bord, largeur: a.largeur };
  };
  const peu = ecartDe(9);
  const beaucoup = ecartDe(200);
  assert.ok(beaucoup.ecart < peu.ecart && beaucoup.bord < peu.bord);
  assert.ok(beaucoup.ecart < beaucoup.largeur / 8, 'les photos restent bien plus larges que leurs écarts');
  assert.ok(beaucoup.ecart > 2 * beaucoup.bord, 'deux liserés ne se touchent jamais');
});
