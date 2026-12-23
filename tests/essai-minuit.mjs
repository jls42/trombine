// Minuit, le 31 décembre : le compte à rebours prend l'écran quoi qu'il montre, souhaite la bonne année, puis rend la main
// comme il l'a trouvée. L'horloge de Chrome est mise au 31 au soir, puis avancée à la main. L'essai des réglages, lui, est
// joué avec la télé : voir essai-tele.mjs.
//
//   node tests/essai-minuit.mjs <photo.jpg> <dossier de sortie>

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

import { Parcours } from './parcours.mjs';

const [photo, sortie] = process.argv.slice(2);
const parcours = await Parcours.ouvrir({ sortie });
const { soiree } = parcours;

const le31 = (heure, minute, seconde) => new Date(2026, 11, 31, heure, minute, seconde);
const SECONDE = 1000;

/** L'écran du PC, son horloge à cette heure-là. Elle avance ensuite d'elle-même. */
const ecranA = (instant) => parcours.ecran(undefined, (page) => page.clock.install({ time: instant }));

const minuitEnGrand = (page) => page.waitForSelector('#scene-minuit.visible', { timeout: 20_000 });
const voeux = (page) => page.waitForSelector('#scene-minuit.voeux', { timeout: 20_000 });
const minuitParti = (page) => page.waitForSelector('#scene-minuit:not(.visible)', { state: 'attached' });

/** Rien à l'écran, pas même une photo : après les vœux, l'écran d'attente revient. */
async function sansPhoto() {
  const page = await ecranA(le31(23, 58, 30)); // avant la dernière minute : sinon, sur un PC lent, le décompte arrive le premier
  await page.click('#fermer-qr');
  await page.waitForSelector('#attente:not([hidden])');
  await page.clock.fastForward(35 * SECONDE);
  await minuitEnGrand(page);
  assert.equal(await page.isVisible('#attente'), false);
  await page.clock.fastForward(60 * SECONDE);
  await voeux(page);
  assert.equal(await page.textContent('#minuit-annee'), '2027');
  await page.clock.fastForward(61 * SECONDE);
  await minuitParti(page);
  await page.waitForSelector('#attente:not([hidden])');
  await page.close();
}

/** En pause, devant les photos : le mot des dix minutes, le décompte, les vœux, puis les photos, toujours en pause. */
async function enPause() {
  const page = await ecranA(le31(23, 58, 40));
  await page.click('#fermer-qr');
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#scene-une')).opacity === '1');
  await page.keyboard.press(' ');
  await page.waitForSelector('#minuit-bientot:text-is("Minuit dans 1 minute")');
  await parcours.capturer(page, '1-dans-une-minute');
  await page.clock.fastForward(25 * SECONDE);
  await minuitEnGrand(page);
  assert.equal(await page.isVisible('#minuit-bientot'), false);
  assert.ok(Number(await page.textContent('#minuit-chiffre')) <= 60);
  await page.waitForTimeout(2000); // le temps du fondu
  await parcours.capturer(page, '2-decompte');
  for (const touche of ['ArrowRight', 'm', 's', 'b']) await page.keyboard.press(touche);
  await page.waitForTimeout(1600);
  assert.ok(await page.isVisible('#scene-minuit.visible'), 'les touches ne chassent pas le compte à rebours');
  assert.equal(
    await page.isVisible(
      '#scene-une.visible, #scene-mur.visible, #scene-sapin.visible, #scene-globe.visible',
    ),
    false,
  );
  await page.clock.fastForward(45 * SECONDE);
  await page.waitForSelector('#minuit-chiffre.final');
  await parcours.capturer(page, '3-dernieres-secondes');
  await page.clock.fastForward(10 * SECONDE);
  await voeux(page);
  await page.waitForTimeout(2000);
  await parcours.capturer(page, '4-bonne-annee');
  await page.clock.fastForward(61 * SECONDE);
  await page.waitForSelector('#scene-une.visible');
  await page.waitForSelector('#pause:not([hidden])');
  await page.close();
}

/** Un panneau oublié ouvert passerait devant tout, et cacherait minuit à la salle. */
async function panneauOublie() {
  for (const [touche, panneau] of [
    ['r', '#reglages'],
    ['e', '#fin'],
  ]) {
    const page = await ecranA(le31(23, 58, 50));
    await page.click('#fermer-qr');
    await page.waitForSelector('#scene-une.visible');
    await page.keyboard.press(touche);
    await page.waitForSelector(`${panneau}[open]`);
    await page.clock.fastForward(20 * SECONDE);
    await minuitEnGrand(page);
    assert.equal(await page.locator('dialog[open]').count(), 0, `${panneau} cache le compte à rebours`);
    await page.close();
  }
}

/** Ouvert après minuit, le QR code à l'écran : les vœux d'abord, puis le QR code revient. */
async function apresMinuit() {
  const page = await ecranA(new Date(2027, 0, 1, 0, 0, 20));
  await voeux(page);
  assert.equal(await page.isVisible('#relier'), false);
  await page.clock.fastForward(41 * SECONDE);
  await minuitParti(page);
  await page.waitForSelector('#relier:not([hidden])');
  await page.close();
}

/** À Noël, rien. Au jour de l'an, le réglage le coupe aussi. */
async function pasCeSoir() {
  for (const reglages of [{ fete: 'noel' }, { minuit: false, fete: 'jour-de-l-an' }]) {
    for (const [cle, valeur] of Object.entries(reglages)) await soiree.regler(cle, valeur);
    const page = await ecranA(le31(23, 59, 55));
    await page.waitForTimeout(3 * SECONDE);
    assert.equal(await page.isVisible('#scene-minuit.visible'), false, JSON.stringify(reglages));
    await page.close();
  }
}

try {
  await soiree.regler('fete', 'jour-de-l-an');
  await sansPhoto();
  const dossier = path.join(soiree.dossier, 'photos');
  for (const i of [1, 2, 3]) await fs.copyFile(photo, path.join(dossier, `photo${i}.jpg`));
  while ((await soiree.liste()).photos.length < 3) await new Promise((ok) => setTimeout(ok, 200));
  await soiree.regler('affichage', 'une');
  await soiree.regler('invites', true); // leur coin, à droite, laisse sa place à l'annonce et au décompte
  await enPause();
  await soiree.regler('invites', false);
  await panneauOublie();
  await apresMinuit();
  await pasCeSoir();
  console.log('bon : minuit prend l’écran, souhaite la bonne année, puis rend la main comme il l’a trouvée');
} finally {
  await parcours.finir();
}
