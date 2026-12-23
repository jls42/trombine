// Le 31 décembre, l'écran est resté sur Noël : il demande s'il faut passer au jour de l'an.
//
//   node tests/essai-rappel.mjs <dossier de sortie>

import assert from 'node:assert/strict';

import { Parcours } from './parcours.mjs';

const SECONDE = 1000;
const [sortie] = process.argv.slice(2);
const parcours = await Parcours.ouvrir({ sortie });
const { soiree } = parcours;

const ecranLe31 = (...heure) =>
  parcours.ecran({ width: 1280, height: 720 }, (page) =>
    page.clock.install({ time: new Date(2026, 11, 31, ...heure) }),
  );

/** « Non » suffit une fois, à l'accueil comme ensuite devant les photos. */
async function garderNoel() {
  const page = await ecranLe31(20, 0, 0);
  await page.waitForSelector('#relier #rappel-fete:not([hidden])');
  await parcours.capturer(page, '1-accueil');
  await page.click('#garder-la-fete');
  await page.click('#fermer-qr');
  await page.clock.runFor(30 * SECONDE);
  assert.equal(await page.isVisible('#rappel-fete'), false, 'la question ne revient pas');
  assert.equal(soiree.application.reglages.valeurs.fete, 'noel');
  await page.close();
}

/** « Oui » change les images, et amène le compte à rebours. */
async function passerAuJourDeLAn() {
  const page = await ecranLe31(23, 58, 30);
  await page.click('#fermer-qr');
  await page.waitForSelector('#messages > #rappel-fete:not([hidden])');
  await parcours.capturer(page, '2-photos');
  await page.keyboard.press('q');
  await page.waitForSelector('#relier #rappel-fete:not([hidden])'); // de retour sous le choix de la fête : il ne cache pas le code
  await page.keyboard.press('q');
  await page.waitForSelector('#messages > #rappel-fete:not([hidden])');
  await page.click('#changer-de-fete');
  await page.waitForSelector('#rappel-fete', { state: 'hidden' });
  assert.equal(soiree.application.reglages.valeurs.fete, 'jour-de-l-an');
  await page.clock.fastForward(40 * SECONDE);
  await page.waitForSelector('#scene-minuit.visible');
  await page.close();
}

/** Un message qui dure, comme « Le réseau a changé », ne cache pas la question : un clic doit pouvoir y répondre. */
async function sousUnMessageQuiDure() {
  const page = await ecranLe31(20, 0, 0);
  await page.route('**/api/ecran/liste', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), reseauChange: true } });
  });
  await page.click('#fermer-qr');
  await page.waitForSelector('#reseau:not([hidden])');
  await parcours.capturer(page, '3-avec-un-message');
  await page.click('#garder-la-fete', { timeout: 5 * SECONDE });
  await page.waitForSelector('#rappel-fete', { state: 'hidden' });
  await page.close();
}

/** Ni la télé, ni l'appli Android sur sa télé ne posent de question : personne n'y touche. */
async function jamaisSurLaTele() {
  const page = await parcours.ecran({ width: 1280, height: 720 }, async (vierge) => {
    await vierge.clock.install({ time: new Date(2026, 11, 31, 20, 0, 0) });
    await vierge.addInitScript(() => {
      globalThis.appliTrombine = { changement() {}, enImages: () => true };
    });
  });
  await page.waitForSelector('#relier:not([hidden])');
  await page.clock.runFor(30 * SECONDE);
  assert.equal(await page.isVisible('#rappel-fete'), false);
  await page.close();
}

await soiree.regler('fete', 'noel');
await soiree.regler('minuit', true);
await jamaisSurLaTele();
await garderNoel();
await sousUnMessageQuiDure();
await passerAuJourDeLAn();
console.log('bon : le 31, l’écran resté sur Noël propose le jour de l’an, une seule fois');
await parcours.finir();
