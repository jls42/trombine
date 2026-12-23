// Chaque bouton de chaque vue doit être atteignable, sur un petit téléphone comme sur un grand, debout et
// couché, et sur l'écran du PC quel que soit le projecteur : visible ou à portée de défilement, et jamais
// recouvert.
//
//   node tests/essai-tailles.mjs <photo.jpg> <dossier de sortie>

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

import { Parcours, attendreResultat } from './parcours.mjs';

const TAILLES = [
  [360, 560],
  [360, 640],
  [412, 800],
  [740, 340],
  [863, 320],
];
const PROJECTEURS = [
  [1024, 768],
  [1280, 720],
  [1366, 768],
  [1920, 1080],
];

const [photo, sortie] = process.argv.slice(2);
const parcours = await Parcours.ouvrir({ sortie });
const { soiree } = parcours;

/** @returns {Promise<string[]>} les boutons qu'un doigt ou une souris ne peut pas toucher */
const inaccessibles = (page, zone) =>
  page.evaluate((dedans) => {
    const boutons = [...document.querySelectorAll(`${dedans} :is(button, label, a)`)];
    return boutons
      .filter((bouton) => bouton.offsetParent !== null)
      .filter((bouton) => {
        bouton.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const { left, top, width, height } = bouton.getBoundingClientRect();
        // Le centre ne suffit pas : un bouton à moitié recouvert doit se voir aussi.
        return ![0.2, 0.5, 0.8].every((part) =>
          bouton.contains(document.elementFromPoint(left + width / 2, top + height * part)),
        );
      })
      .map((bouton) => bouton.textContent.trim() || bouton.ariaLabel);
  }, zone);

async function verifier(page, vue, { tailles = TAILLES, zone = 'main:not([hidden])' } = {}) {
  await page.waitForTimeout(600);
  for (const [width, height] of tailles) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(200);
    assert.deepEqual(await inaccessibles(page, zone), [], `${vue} en ${width} × ${height}`);
    await parcours.capturer(page, `${vue}-${width}x${height}`);
  }
  console.log(`bon : ${vue}`);
}

const montrer = (page, vue) =>
  page.evaluate(async (nom) => {
    const { montrer: montrerVue } = await import('/telephone/vues.mjs');
    Object.assign(document.querySelector('#toile-direct'), { width: 720, height: 1280 });
    montrerVue(nom);
  }, vue);

/** La barre de commandes, qui apparaît avec la souris, ne doit cacher aucun bouton. */
async function verifierEcran() {
  const page = await parcours.ecran();
  await page.waitForSelector('#relier:not([hidden])');
  await page.evaluate(() => {
    document.querySelector('#autre-carte').hidden = false; // PC à plusieurs cartes réseau : une ligne de plus
    setInterval(() => dispatchEvent(new Event('pointermove')), 500);
  });
  await verifier(page, 'qr', { tailles: PROJECTEURS, zone: ':is(#relier, #barre)' });
  for (const [touche, panneau] of Object.entries({ r: 'reglages', e: 'fin' })) {
    await page.keyboard.press(touche);
    await verifier(page, panneau, { tailles: PROJECTEURS, zone: 'dialog[open]' });
    await page.keyboard.press('Escape');
  }
}

async function envoyer(page) {
  await parcours.photographier(page, photo);
  await page.click('#envoyer');
}

try {
  await verifierEcran();
  await soiree.regler('invites', true);
  await soiree.regler('validation', true);
  await soiree.regler('souvenir', true);
  await soiree.envoyer({ corps: await fs.readFile(photo), code: soiree.application.reglages.codeInvite });
  const page = await parcours.telephone();
  await parcours.photographier(page, photo);
  await page.touchscreen.tap(200, 300);
  await verifier(page, 'retouche');
  await page.click('#envoyer');
  await attendreResultat(page);
  await verifier(page, 'envoi');
  await page.route('**/api/t/**/photos', (route) => route.abort());
  await envoyer(page);
  await page.waitForSelector('#reessayer:not([hidden])', { timeout: 60_000 });
  await verifier(page, 'envoi-coupe');
  await page.click('#retour');
  await verifier(page, 'accueil');
  await page.click('#accueil .valider');
  await page.waitForFunction(() => document.querySelector('#validation-photo').naturalWidth > 0);
  await verifier(page, 'validation');
  await montrer(page, 'direct');
  await verifier(page, 'direct');
} finally {
  await parcours.finir();
}
