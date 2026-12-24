// Ce qui se choisit à chaque fête, dès l'accueil du grand écran : la fête, ce qui va avec elle, et les invités.
//
//   node tests/essai-accueil.mjs <dossier de sortie>

import assert from 'node:assert/strict';

import { Parcours } from './parcours.mjs';
import { verifierLaPlace } from './place.mjs';

// Un gardien factice : les trois façons de relier les téléphones sont là aussi, et prennent leur place.
const parcours = await Parcours.ouvrir({ sortie: process.argv[2], gardien: { demander: () => {} } });
const { reglages } = parcours.soiree.application;

// Le jour d'une fête, l'écran resté sur une autre pose une question : l'essai fixe donc sa date, au lieu de suivre la vraie.
const le = (jour) => (page) => page.clock.install({ time: new Date(2026, 11, jour, 19) });

const options = async (page) => ({
  pereNoel: await page.isVisible('#sans-pere-noel'),
  alcool: await page.isVisible('#sans-alcool'),
});

/** Le panneau des réglages ne montre, lui aussi, que ce qui concerne la fête choisie. */
async function optionsDuPanneau(page) {
  await page.keyboard.press('r');
  await page.waitForSelector('#reglages[open]');
  const visible = (cle) => page.isVisible(`.reglage:has(#reglage-${cle})`);
  const vues = { pereNoel: await visible('sansPereNoel'), alcool: await visible('sansAlcool') };
  await page.click('#fermer-reglages');
  return vues;
}

/** Le PC a bien retenu ce réglage. */
async function retenu(page, cle, valeur) {
  for (let essai = 0; essai < 50 && reglages.valeurs[cle] !== valeur; essai++) await page.waitForTimeout(100);
  assert.equal(reglages.valeurs[cle], valeur, cle);
}

async function choisirLaFete(page, tele) {
  const NOEL = { pereNoel: true, alcool: false };
  const NOUVEL_AN = { pereNoel: false, alcool: true };
  assert.deepEqual([await options(page), await optionsDuPanneau(page)], [NOEL, NOEL]);

  await page.selectOption('#fete', 'jour-de-l-an');
  await page.waitForSelector('#titre-relier:text-is("Photos du Nouvel An")');
  await retenu(page, 'fete', 'jour-de-l-an');
  await page.keyboard.press('ArrowLeft'); // c'est la photo d'avant, pas la fête d'avant
  assert.equal(await page.inputValue('#fete'), 'jour-de-l-an');
  assert.deepEqual([await options(page), await optionsDuPanneau(page)], [NOUVEL_AN, NOUVEL_AN]);
  await tele.waitForFunction(() => document.querySelector('#titre-attente').textContent === 'Bonne année');
  console.log('bon : la fête se choisit dès l’accueil ; ses options, le panneau et la télé suivent');
}

async function regler(page) {
  for (const [id, cle] of [
    ['sans-alcool', 'sansAlcool'],
    ['photos-des-invites', 'invites'],
  ]) {
    await page.click(`#${id}`);
    await retenu(page, cle, true);
    await page.waitForTimeout(1500); // la liste, relue chaque seconde, ne doit pas la faire revenir
    assert.equal(await page.isChecked(`#${id}`), true, id);
  }
  await verifierLaPlace(parcours, page, 'jour-de-l-an');
  await page.selectOption('#fete', 'noel');
  await page.waitForSelector('#titre-relier:text-is("Photos de Noël")');
  await page.click('#sans-pere-noel');
  await retenu(page, 'sansPereNoel', true);
  await verifierLaPlace(parcours, page, 'noel');
  console.log('bon : chaque case est retenue, et tout tient à toutes les tailles');
}

/** Le 31, l'écran resté sur Noël : la question prend la place du choix de la fête, et tout tient encore. */
async function leSoirDuReveillon() {
  const page = await parcours.ecran(undefined, le(31));
  await page.waitForSelector('#relier #rappel-fete:not([hidden])');
  assert.equal(await page.isVisible('#fete'), false);
  await verifierLaPlace(parcours, page, 'noel-le-31');
  await page.click('#garder-la-fete');
  assert.equal(await page.isVisible('#fete'), true, 'le choix de la fête revient');
  console.log('bon : le 31, la question tient à toutes les tailles, puis rend sa place');
}

try {
  const page = await parcours.ecran(undefined, le(16));
  const tele = await parcours.ecran(undefined, le(16));
  await page.waitForSelector('#carte-page:not([hidden])');
  await choisirLaFete(page, tele);
  await regler(page);
  await leSoirDuReveillon();
} finally {
  await parcours.finir();
}
