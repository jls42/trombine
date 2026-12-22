// La fin de soirée : le bilan, puis l'affiche de toutes les photos de l'écran, rangée avec elles et effacée dès qu'on en
// retire une.
//
//   node tests/essai-affiche.mjs <dossier de photos> <dossier de sortie> [nombre de photos]

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

import { dimensionsDuJpeg } from '../lib/photos/dimensions.mjs';
import { Parcours } from './parcours.mjs';

const [source, sortie, nombre = '9'] = process.argv.slice(2);
const parcours = await Parcours.ouvrir({ sortie });
const { soiree } = parcours;
const NOMBRE = Number(nombre);

const photos = path.join(soiree.dossier, 'photos');
const affiches = path.join(photos, 'Affiches');
const lesAffiches = () => fs.readdir(affiches).catch(() => []);

/** Des photos copiées à la main, comme par câble : le dossier fait foi. */
async function remplir() {
  const modeles = (await fs.readdir(source)).filter((nom) => nom.endsWith('.jpg')).sort();
  for (let i = 0; i < NOMBRE; i++) {
    await fs.copyFile(path.join(source, modeles[i % modeles.length]), path.join(photos, `photo${i}.jpg`));
  }
  while ((await soiree.liste()).photos.length < NOMBRE) await new Promise((ok) => setTimeout(ok, 200));
}

async function faireLAffiche(page) {
  await page.keyboard.press('e');
  await page.waitForSelector('#fin[open]');
  assert.match(
    await page.textContent('#fin-bilan'),
    new RegExp(`^${NOMBRE} photos à l'écran, (à|de) \\d{1,2} h \\d\\d`),
  );
  assert.equal(await page.isVisible('#fin-apercu'), false);
  await page.click('#fin-affiche');
  await page.waitForSelector('#fin-apercu:not([hidden])', { timeout: 120_000 });
  assert.match(await page.textContent('#fin-affiche-etat'), /dans le dossier des photos, « Affiches »/);
  await page.waitForTimeout(500);
  await parcours.capturer(page, '1-fin-de-soiree');
  const quitter = await page.locator('#fin-quitter').boundingBox();
  assert.ok(quitter && quitter.y + quitter.height <= 720, '« Quitter » reste visible, aperçu compris');
  const [nom] = await lesAffiches();
  const image = await fs.readFile(path.join(affiches, nom));
  assert.deepEqual(
    dimensionsDuJpeg(image),
    { largeur: 4961, hauteur: 3508 },
    'une feuille A3, à 300 points par pouce',
  );
  await fs.writeFile(path.join(sortie, '2-affiche.jpg'), image);
  assert.equal((await soiree.liste()).photos.length, NOMBRE, 'le diaporama ne la montre pas');
}

async function retirerUnePhoto(page) {
  await page.click('#fin-annuler');
  await page.waitForTimeout(1500);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(900);
  await page.keyboard.press('Delete');
  while ((await soiree.liste()).photos.length === NOMBRE) await page.waitForTimeout(200);
  assert.deepEqual(await lesAffiches(), [], 'l’affiche montrait la photo retirée');
}

try {
  await remplir();
  await soiree.regler('affichage', 'une');
  const page = await parcours.diaporama();
  await page.waitForSelector('#scene-une.visible');
  await faireLAffiche(page);
  await retirerUnePhoto(page);
  console.log('bon : le bilan, l’affiche rangée avec les photos, puis effacée avec la photo retirée');
} finally {
  await parcours.finir();
}
