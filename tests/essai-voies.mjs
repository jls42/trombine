// L'accueil du grand écran : choisir comment relier les téléphones, la légende des touches, le mode d'emploi.
// Un gardien factice tient lieu de Wi-Fi et de tunnel : rien ne s'ouvre pour de vrai.
//
//   node tests/essai-voies.mjs <dossier de sortie>

import assert from 'node:assert/strict';

import { JPEG } from './aides.mjs';
import { Parcours } from './parcours.mjs';
import { verifierLaPlace } from './place.mjs';

const NOM_PUBLIC = 'quatre-mots-au-hasard.trycloudflare.com';
const OUVERTES = { borne: '192.168.137.1', internet: NOM_PUBLIC };

const demandes = [];
const parcours = await Parcours.ouvrir({
  sortie: process.argv[2],
  gardien: { demander: (demande) => demandes.push(demande) },
});
const { soiree } = parcours;
const { voies, reglages } = soiree.application;
const raconter = (voie, etat, details) => voies.recevoir({ voie, etat, ...details });

const contenu = (page, code) => page.locator(code).getAttribute('data-texte');

async function choisir(page, voie) {
  await page.click(`[data-voie=${voie}]`);
  await page.waitForSelector('#patience', { state: 'visible' });
  assert.equal(await page.isVisible('#carte-page'), false, 'pas de vieux code pendant qu’on attend');
  assert.match(await page.textContent('#sans-code'), /Le QR code se prépare/);
  await verifierLaPlace(parcours, page, `${voie}-se-prepare`);
  raconter(voie, 'ouverte', { adresse: OUVERTES[voie] });
  await page.waitForSelector('#carte-page:not([hidden])');
  assert.equal(await page.isVisible('#sans-code'), false);
}

/** Cloudflare tarde parfois de longues minutes : c'est dit là où on attend le code, et une seule fois. */
async function patienter(page) {
  raconter('internet', 'attente', { raison: 'Publication' });
  await page.waitForFunction(() => document.querySelector('#sans-code').textContent.includes('20 minutes'));
  assert.doesNotMatch(await page.textContent('#note-voie'), /20 minutes/);
  await verifierLaPlace(parcours, page, 'internet-tarde');
  raconter('internet', 'ouverte', { adresse: NOM_PUBLIC });
  await page.waitForSelector('#carte-page:not([hidden])');
  console.log('bon : un passage qui tarde le dit à la place du code');
}

async function passerParLesTroisVoies(page) {
  await page.waitForSelector('#carte-page:not([hidden])');
  await verifierLaPlace(parcours, page, 'commun');

  await choisir(page, 'internet');
  assert.equal(await contenu(page, '#qr'), `https://${NOM_PUBLIC}/t/${reglages.code}/`);
  assert.match(await page.textContent('#note-voie'), /service extérieur/);
  await verifierLaPlace(parcours, page, 'internet');
  await patienter(page);

  await choisir(page, 'borne');
  const { nom, cle } = voies.wifi;
  assert.equal(await contenu(page, '#qr-borne'), `WIFI:T:WPA;S:${nom};P:${cle};;`);
  assert.match(await contenu(page, '#qr'), /^http:\/\/192\.168\.137\.1:/);
  await verifierLaPlace(parcours, page, 'borne');
  const reveillon = await parcours.ecran(undefined, ({ clock }) =>
    clock.install({ time: new Date(2026, 11, 31, 19) }),
  );
  await reveillon.waitForSelector('#relier.deux-codes #rappel-fete:not([hidden])'); // une question de plus
  await verifierLaPlace(parcours, reveillon, 'borne-le-31');
  await reveillon.close();
  console.log('bon : trois voies, à toutes les tailles, question du réveillon comprise');
}

async function echouer(page) {
  raconter('borne', 'echec', { raison: 'RadioNotAvailable' });
  await page.waitForSelector('[data-voie=commun][aria-pressed=true]');
  assert.match(await page.textContent('#note-voie'), /Rallume-le/);
  assert.ok(await page.isVisible('#qr'), 'un code reste à l’écran');
  console.log('bon : une voie en échec ramène au Wi-Fi commun, et dit pourquoi');
}

async function lireLeModeDEmploi(page) {
  // La barre, venue avec la souris, l'a remplacée un moment.
  await page.waitForSelector('#legende', { state: 'visible' });
  await page.keyboard.press('a');
  const titre = page.frameLocator('#livre').locator('h1').first();
  assert.match(await titre.textContent(), /pas à pas/);
  await parcours.capturer(page, 'mode-d-emploi');
  await titre.click(); // un appui dans la page, pour la faire défiler, y emmène aussi le clavier
  await page.keyboard.press('Escape');
  await page.waitForSelector('#aide', { state: 'hidden' });
  await page.keyboard.press('a');
  await page.waitForSelector('#aide[open]');
  await page.click('#fermer-aide');
  await page.waitForSelector('#aide', { state: 'hidden' });
  console.log('bon : la touche A ouvre le mode d’emploi, Échap et son bouton le ferment');
}

/** Chaque réglage à sa place : une ligne mal nommée est déjà partie se coller dans un coin de l'écran. */
async function regarderLesReglages(page) {
  await page.keyboard.press('r');
  await page.waitForSelector('#reglages[open]');
  const dehors = await page.evaluate(() => {
    const panneau = document.querySelector('#liste-reglages').getBoundingClientRect();
    return [...document.querySelectorAll('.reglage')]
      .filter((ligne) => ligne.checkVisibility())
      .filter((ligne) => ligne.getBoundingClientRect().width < panneau.width - 1)
      .map((ligne) => ligne.textContent);
  });
  assert.deepEqual(dehors, []);
  await parcours.capturer(page, 'reglages');
  await page.click('#fermer-reglages');
  for (const [ecartes, dit] of [
    [['fond/pole-nord'], '1 retiré : choisir'],
    [['fond/pole-nord', 'fond/grand-sapin'], '2 retirés : choisir'],
    [[], 'Tout est proposé : choisir'],
  ]) {
    await soiree.regler('ecartes', ecartes);
    await page.keyboard.press('r');
    await page.waitForSelector(`#reglages button:text-is("${dit}")`);
    await page.click('#fermer-reglages');
  }
  console.log('bon : chaque réglage est à sa place');
}

/** Le coin des invités suit la voie : le Wi-Fi de ce PC s'y montre tout seul, et par Internet il n'y en a pas. */
async function accueillirLesInvites(page) {
  await soiree.regler('invites', true);
  await soiree.envoyer({ corps: JPEG });
  await page.waitForSelector('#scenes:not([hidden])');
  assert.equal(await page.isVisible('#legende'), false, 'rien ne gêne les photos');
  for (const [voie, wifi] of [
    ['borne', true],
    ['internet', false],
  ]) {
    await voies.choisir(voie);
    raconter(voie, 'ouverte', { adresse: OUVERTES[voie] });
    await page.waitForFunction((visible) => document.querySelector('#etape-wifi').hidden !== visible, wifi);
  }
  assert.equal(await contenu(page, '#qr-invites'), `https://${NOM_PUBLIC}/t/${reglages.codeInvite}/`);
  raconter('internet', 'coupee', { adresse: NOM_PUBLIC });
  await page.waitForSelector('#qr-invites', { state: 'hidden' });
  assert.equal(await page.textContent('#etape-photo'), 'Un instant…');
  console.log('bon : le coin des invités suit la voie choisie, et ne garde pas un vieux code');
}

/** Des téléphones sont là : un appui malheureux ne doit pas les couper tous. */
async function changerAvecDesTelephones(page) {
  await page.keyboard.press('q');
  await page.waitForSelector('#relier:not([hidden])');
  await page.waitForFunction(() =>
    document.querySelector('#sans-code').textContent.includes('Internet est coupé'),
  );
  raconter('internet', 'ouverte', { adresse: NOM_PUBLIC });
  await page.waitForSelector('#carte-page:not([hidden])');
  const avant = demandes.length;
  await page.click('[data-voie=internet]'); // déjà choisie : rien à faire
  await page.click('[data-voie=borne]');
  await page.waitForFunction(() =>
    document.querySelector('#note-voie').textContent.includes('Appuie encore'),
  );
  assert.equal(demandes.length, avant, 'rien n’a changé après un seul appui');
  await page.waitForTimeout(900);
  await page.click('[data-voie=borne]');
  await page.waitForSelector('[data-voie=borne][aria-pressed=true]');
  assert.equal(demandes.at(-1).voie, 'borne');
  console.log('bon : avec des téléphones reliés, changer de voie demande confirmation');
}

try {
  const page = await parcours.ecran();
  await passerParLesTroisVoies(page);
  await echouer(page);
  await lireLeModeDEmploi(page);
  await regarderLesReglages(page);
  await accueillirLesInvites(page);
  await changerAvecDesTelephones(page);
} finally {
  await parcours.finir();
}
