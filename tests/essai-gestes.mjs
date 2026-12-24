// Le réglage au doigt : glisser, pincer, tourner, ajouter, enlever, choisir pour une seule personne.
// Et la photo qui part même si la recherche des visages est en panne.
//
//   node tests/essai-gestes.mjs <photo.jpg> <dossier de sortie>

import assert from 'node:assert/strict';

import { bouger, suite } from './doigt.mjs';
import { Parcours, attendreResultat } from './parcours.mjs';

const [photo, sortie] = process.argv.slice(2);
const parcours = await Parcours.ouvrir({ sortie });
const { soiree } = parcours;

const nombre = async () => (await soiree.liste()).photos.length;
const empreinte = (page) =>
  page.evaluate(() => document.querySelector('#toile').toDataURL('image/jpeg', 0.5).length);

async function essayerLesGestes(page) {
  const cadre = await page.locator('#toile').boundingBox();
  const [x, y] = [cadre.x + cadre.width / 2, cadre.y + cadre.height * 0.3];
  assert.equal(await page.isHidden('#enlever'), true, 'personne n’est choisi au départ');
  let avant = await empreinte(page);
  await bouger(
    page,
    suite(9, (i) => [[x + i * 8, y + i * 5]]),
  );
  assert.equal(await page.isHidden('#enlever'), false, 'toucher une personne la choisit');
  assert.notEqual(await empreinte(page), avant, 'glisser déplace sa tenue');
  await parcours.capturer(page, 'gestes-1-glisse');

  avant = await empreinte(page);
  const ecarter = (i) => {
    const [rayon, angle] = [30 + i * 4, i * 0.05];
    const [dx, dy] = [rayon * Math.cos(angle), rayon * Math.sin(angle)];
    return [
      [x + 64 - dx, y + 40 - dy],
      [x + 64 + dx, y + 40 + dy],
    ];
  };
  await bouger(page, suite(11, ecarter));
  assert.notEqual(await empreinte(page), avant, 'pincer agrandit et tourne');
  await parcours.capturer(page, 'gestes-2-pince');
}

async function essayerLesBoutons(page) {
  for (const bouton of ['#reduire', '#agrandir']) {
    const taille = await empreinte(page);
    await page.click(bouton);
    await page.waitForTimeout(200);
    assert.notEqual(await empreinte(page), taille, `${bouton} change la taille`);
  }
  await parcours.capturer(page, 'gestes-taille');
  await page.click('#enlever');
  assert.equal(await page.isHidden('#enlever'), true);
  await page.click('#ajouter');
  assert.equal(await page.isHidden('#enlever'), false, 'la personne ajoutée est choisie');
  await parcours.capturer(page, 'gestes-3-ajoute');
  const avant = await empreinte(page);
  await page.click('#decor');
  await page.waitForTimeout(200);
  assert.notEqual(await empreinte(page), avant, 'le cadre se retire');
  await page.click('#envoyer');
  await attendreResultat(page);
  assert.equal(await nombre(), 1);
}

async function retirerLaPhoto(page) {
  await page.dblclick('#retirer');
  assert.equal(await page.textContent('#retirer'), 'Toucher encore pour effacer');
  assert.equal(await nombre(), 1, 'un double appui n’efface rien');
  await page.waitForTimeout(900);
  await page.click('#retirer');
  await attendreResultat(page, 'Photo effacée.');
  assert.equal(await page.isVisible('#vignette'), false, 'ni cadre vide, ni icône d’image cassée à sa place');
  assert.equal(await nombre(), 0);
}

async function essayerSansDetection() {
  const avant = (page) => page.route('**/vendor/mediapipe/**', (route) => route.abort());
  const page = await parcours.telephone({ avant });
  await parcours.photographier(page, photo);
  assert.match(await page.textContent('#aide-retouche'), /pas pu chercher les visages/);
  await parcours.capturer(page, 'gestes-4-sans-detection');
  await page.click('#envoyer');
  await attendreResultat(page);
  assert.equal(await nombre(), 1);
}

try {
  const page = await parcours.telephone();
  await parcours.photographier(page, photo);
  await parcours.capturer(page, 'gestes-0-depart');
  await essayerLesGestes(page);
  await essayerLesBoutons(page);
  await retirerLaPhoto(page);
  await essayerSansDetection();
} finally {
  await parcours.finir();
}
console.log('bon : gestes, boutons, retrait, et envoi sans détection');
