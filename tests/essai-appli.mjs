// Dans l'appli Android, une télé ne reçoit que des images. La page annonce donc chaque changement, même quand aucune photo ne
// défile encore : sinon le code des invités n'arriverait jamais à la télé, et le compte à rebours y resterait figé.
//
//   node tests/essai-appli.mjs <dossier de sortie>

import assert from 'node:assert/strict';

import { Parcours } from './parcours.mjs';

const [sortie] = process.argv.slice(2);
const parcours = await Parcours.ouvrir({ sortie });
const { soiree } = parcours;

/** À la place de l'appli : retient ce qui se voit à chaque annonce, puisque c'est là qu'elle prend son image. */
function ecouterCommeLAppli() {
  globalThis.annonces = [];
  const changement = () => {
    const [coin, code] = ['#invites', '#qr-invites'].map((nom) => document.querySelector(nom));
    globalThis.annonces.push(!coin.hidden && !code.hidden && code.width > 0);
  };
  globalThis.appliTrombine = { changement };
}

async function ouvrirDansLAppli() {
  const page = await parcours.ecran({ width: 1280, height: 720 });
  await page.addInitScript(ecouterCommeLAppli);
  await page.goto('about:blank'); // sinon « #photos » ne rechargerait pas la page
  await page.goto(`http://localhost:${soiree.port}/ecran#photos`);
  await page.waitForSelector('#attente:not([hidden])');
  await page.waitForTimeout(1500);
  return page;
}

/** La même appli, au moment de minuit : son image est prise 1,6 s après l'annonce, voir EcranVirtuel.java. */
function photographierCommeLAppli() {
  globalThis.images = [];
  let prise;
  const lire = (nom) => document.querySelector(nom).textContent.trim();
  const photographier = () => {
    const scene = document.querySelector('#scene-minuit');
    if (!scene.classList.contains('visible')) return;
    const voeux = scene.classList.contains('voeux');
    const texte = voeux ? lire('.souhait') : lire('.decompte');
    globalThis.images.push({ texte: texte.replaceAll(/\s+/g, ' '), secondes: new Date().getSeconds() });
  };
  const changement = () => {
    clearTimeout(prise);
    prise = setTimeout(photographier, 1600);
  };
  globalThis.appliTrombine = { changement, enImages: () => true };
}

/** Le 31 au soir, sur la télé : chaque image reste vraie jusqu'à la suivante, et la bonne année arrive à minuit. */
async function minuitEnImages() {
  await soiree.regler('fete', 'jour-de-l-an');
  const page = await parcours.ecran({ width: 1920, height: 1080 }, async (vierge) => {
    await vierge.clock.install({ time: new Date(2026, 11, 31, 23, 58, 50) });
    await vierge.addInitScript(photographierCommeLAppli);
  });
  await page.goto('about:blank');
  await page.goto(`http://localhost:${soiree.port}/ecran#photos`);
  await page.waitForSelector('#attente:not([hidden])');
  await page.clock.runFor(85_000);
  const images = await page.evaluate(() => globalThis.images);
  assert.deepEqual(
    images.map(({ texte }) => texte),
    [
      'Minuit dans moins d’une minute',
      'Minuit dans moins de 30 secondes',
      'Tous ensemble ! 10, 9, 8…',
      'Bonne année 2027',
    ],
  );
  await page.close();
}

const annonces = (page) => page.evaluate(() => globalThis.annonces);

/** Change le réglage, et attend l'annonce qui le montre : « true » si le code des invités est à l'écran. */
async function basculer(page, invites) {
  const avant = (await annonces(page)).length;
  await soiree.regler('invites', invites);
  await page.waitForFunction((nombre) => globalThis.annonces.length > nombre, avant, { timeout: 8000 });
  assert.equal((await annonces(page)).at(-1), invites, 'l’image prise à ce moment-là montre le bon état');
}

/** La colonne des invités ne cache rien de l'accueil. */
async function verifierLaPlace(page) {
  const colonne = await page.locator('#invites').boundingBox();
  for (const nom of ['#attente h1', '#attente p', '#attente img']) {
    const { x, width } = await page.locator(nom).boundingBox();
    assert.ok(x >= 0 && x + width <= colonne.x, `${nom} passe sous la colonne des invités`);
  }
}

try {
  const page = await ouvrirDansLAppli();
  await basculer(page, true);
  await parcours.capturer(page, '1-invites-sans-photo');
  await verifierLaPlace(page);
  const nombre = (await annonces(page)).length;
  await page.waitForTimeout(6000);
  assert.equal((await annonces(page)).length, nombre, 'rien ne change : rien à annoncer');
  await basculer(page, false);
  await parcours.capturer(page, '2-sans-invites');
  await minuitEnImages();
} finally {
  await parcours.finir();
}
console.log('bon : le code des invités arrive à la télé, et s’en va, sans attendre une photo');
