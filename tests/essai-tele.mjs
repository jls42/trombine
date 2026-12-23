// « Sur une télé » : la seconde page montre ce que montre le PC, et lui seul commande. La télé elle-même est jouée ici : ses
// messages passent d'une page à l'autre, comme le navigateur les ferait passer.
//
//   node tests/essai-tele.mjs <photo.jpg> <dossier de sortie>

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

import { Parcours } from './parcours.mjs';

const [photo, sortie] = process.argv.slice(2);
const parcours = await Parcours.ouvrir({ sortie });
const { soiree } = parcours;

/** Le navigateur du PC propose une télé : ce qu'on lui envoie ressort par « versLaTele ». */
const jouerLeNavigateur = () => {
  globalThis.PresentationRequest = class {
    constructor([adresse]) {
      globalThis.adresseEnvoyee = adresse;
    }
    async start() {
      const liaison = new EventTarget();
      const finir = () => {
        liaison.state = 'terminated';
        liaison.dispatchEvent(new Event('terminate'));
      };
      return Object.assign(liaison, { state: 'connected', send: globalThis.versLaTele, terminate: finir });
    }
  };
};

/** La page de la télé reçoit les messages par ce canal. */
const jouerLaTele = () => {
  const liaison = new EventTarget();
  const liste = Object.assign(new EventTarget(), { connections: [liaison] });
  const receiver = { connectionList: Promise.resolve(liste) };
  Object.defineProperty(Navigator.prototype, 'presentation', { get: () => ({ receiver }) });
  globalThis.recevoir = (data) => liaison.dispatchEvent(new MessageEvent('message', { data }));
};

const sceneVisible = (page, nom) => page.waitForSelector(`#scene-${nom}.visible`);

async function ouvrirLaTele(contexte, adresse) {
  const tele = await contexte.newPage();
  await tele.addInitScript(jouerLaTele);
  await tele.setViewportSize({ width: 1280, height: 720 });
  await tele.goto(adresse);
  await tele.waitForFunction(() => document.documentElement.classList.contains('tele'));
  return tele;
}

/** L'essai du compte à rebours, depuis les réglages : il passe sur la télé, à la même seconde, puis rend les photos. */
async function essayerMinuit(pc, tele) {
  await soiree.regler('fete', 'jour-de-l-an');
  await pc.waitForFunction(() => document.documentElement.dataset.fete === 'jour-de-l-an');
  await pc.keyboard.press('r');
  await pc.waitForSelector('#reglages[open] .horloge');
  assert.match(await pc.textContent('.horloge'), /^Il est \d\d:\d\d:\d\d à l’horloge de ce PC/);
  await pc.click('#reglages button:text("Voir l’essai")');
  await Promise.all([sceneVisible(pc, 'minuit'), sceneVisible(tele, 'minuit')]);
  await parcours.capturer(tele, 'tele-minuit');
  const voeux = (page) => page.waitForSelector('#scene-minuit.voeux', { timeout: 25_000 });
  await Promise.all([voeux(pc), voeux(tele)]);
  assert.equal(await tele.textContent('#minuit-annee'), await pc.textContent('#minuit-annee'));
  await pc.waitForTimeout(2000); // le temps du fondu
  await parcours.capturer(tele, 'tele-bonne-annee');
  const retour = (page) => page.waitForSelector('#scene-une.visible', { timeout: 25_000 });
  await Promise.all([retour(pc), retour(tele)]);
  assert.equal(await tele.isVisible('#scene-minuit.visible'), false);
}

try {
  const dossier = path.join(soiree.dossier, 'photos');
  for (const i of [1, 2, 3, 4, 5]) await fs.copyFile(photo, path.join(dossier, `photo${i}.jpg`));
  while ((await soiree.liste()).photos.length < 5) await new Promise((ok) => setTimeout(ok, 200));
  await soiree.regler('affichage', 'une');

  const pc = await parcours.ecran();
  const contexte = pc.context();
  let tele = null;
  const enAttente = [];
  await contexte.exposeFunction('versLaTele', (message) => {
    if (tele) void tele.evaluate((m) => globalThis.recevoir(m), message);
    else enAttente.push(message);
  });
  await pc.evaluate(jouerLeNavigateur);
  await pc.click('#fermer-qr');
  await sceneVisible(pc, 'une');

  await pc.keyboard.press('t');
  await pc.waitForFunction(() => document.querySelector('#annonce').textContent.includes('sur la télé'));
  const adresse = await pc.evaluate(() => globalThis.adresseEnvoyee);
  assert.equal(adresse, `http://localhost:${soiree.port}/ecran#tele`);
  assert.ok(enAttente.length > 0, 'ce qui est déjà à l’écran part aussitôt');

  tele = await ouvrirLaTele(contexte, adresse);
  await tele.evaluate((m) => globalThis.recevoir(m), enAttente.at(-1));
  await sceneVisible(tele, 'une');
  assert.equal(await tele.isVisible('#relier'), false, 'pas de QR code du téléphone principal');
  assert.equal(await tele.isVisible('#barre'), false);

  for (const [touche, scene] of Object.entries({ m: 'mur', s: 'sapin', b: 'globe' })) {
    await pc.keyboard.press(touche);
    await Promise.all([sceneVisible(pc, scene), sceneVisible(tele, scene)]);
  }
  const montree = (page) =>
    page.evaluate(() => document.querySelector('#globe-photo [data-photo]').dataset.photo);
  assert.equal(await montree(tele), await montree(pc), 'la même photo des deux côtés');
  await parcours.capturer(tele, 'tele-globe');
  await essayerMinuit(pc, tele);

  await pc.keyboard.press('t');
  await pc.waitForFunction(() => document.querySelector('#annonce').textContent.includes('libérée'));
  assert.deepEqual(parcours.erreurs, []);
  console.log('bon : la télé suit le PC, scène après scène, puis se libère');
} finally {
  await parcours.finir();
}
