// Dans l'appli Android, une télé ne reçoit que des images. La page annonce donc chaque changement, même quand aucune photo ne
// défile encore : sinon le code des invités n'arriverait jamais à la télé. Le compte à rebours : essai-appli-minuit.mjs.
//
//   node tests/essai-appli.mjs <photo.jpg> <dossier de sortie>

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

import { Parcours } from './parcours.mjs';

const [photo, sortie] = process.argv.slice(2);
const corps = await fs.readFile(photo);
const parcours = await Parcours.ouvrir({ sortie });
const { soiree } = parcours;

/** À la place de l'appli : retient ce qui se voit à chaque annonce, puisque c'est là qu'elle prend son image. */
function ecouterCommeLAppli() {
  globalThis.annonces = [];
  const changement = () => {
    const [coin, code] = ['#invites', '#qr-invites'].map((nom) => document.querySelector(nom));
    globalThis.annonces.push(!coin.hidden && !code.hidden && code.width > 0);
  };
  globalThis.appliTrombine = { changement, enImages: () => true };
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

/** Le dossier des photos est caché dans l'appli : ni « Ouvrir le dossier », ni une affiche que personne ne retrouverait. */
async function finirLaSoiree(page) {
  await soiree.envoyer();
  await page.waitForSelector('#scenes:not([hidden])');
  await page.keyboard.press('e');
  await page.waitForSelector('#fin[open]');
  assert.match(await page.textContent('#fin-bilan'), /^Une photo/);
  for (const inutile of ['#fin-garder', '#fin-affiche'])
    assert.equal(await page.isVisible(inutile), false, inutile);
  await parcours.capturer(page, '3-fin-de-soiree');
}

/** Retirée du mur, une photo quitte aussi la télé : sans annonce, l'ancienne image y resterait jusqu'à la scène suivante. */
async function retirerDuMur(page) {
  await page.keyboard.press('Escape');
  for (let i = 0; i < 3; i++) await soiree.envoyer({ corps });
  await parcours.attendre(page, async () => (await import('/ecran/etat.mjs')).etat.photos.size === 4);
  await parcours.attendre(page, async () => !(await import('/ecran/regie.mjs')).regie.programme.nouvelles);
  await page.keyboard.press('m');
  await page.waitForSelector('#scene-mur.visible');
  await page.waitForTimeout(1500);
  const avant = (await annonces(page)).length;
  const surLeMur = page.locator('#scene-mur.visible [data-photo]');
  const nombre = await surLeMur.count();
  await soiree.application.album.retirer(await surLeMur.first().getAttribute('data-photo'));
  await page.waitForFunction((annoncees) => globalThis.annonces.length > annoncees, avant, { timeout: 5000 });
  assert.equal(await surLeMur.count(), nombre - 1);
}

/** L'appli prend son image 1,6 s après l'annonce : des photos qui s'installent l'une après l'autre y manqueraient. */
async function verifierLesGrandesScenes(page) {
  for (let i = 0; i < 28; i++) await soiree.envoyer({ corps }); // trente, avec les deux qui restent du mur d'avant
  await page.reload(); // déjà là à l'ouverture : elles ne passent pas une par une comme des nouvelles
  await page.waitForSelector('.scene.visible');
  for (const [touche, scene, photos] of [
    ['m', 'scene-mur', 20],
    ['s', 'scene-sapin', 30],
  ]) {
    await page.keyboard.press(touche);
    await page.waitForSelector(`#${scene}.visible`);
    const opacites = await page.$$eval(`#${scene} [data-photo]`, (vues) =>
      vues.map((vue) => getComputedStyle(vue).opacity),
    );
    assert.deepEqual(opacites, Array(photos).fill('1'), `${scene} : complet dès l'annonce`);
    await parcours.capturer(page, `4-${scene}`);
  }
}

/** Téléphone tenu droit : la page du QR code ne dépasse pas en largeur, et la barre ne cache pas son dernier bouton. */
async function verifierDebout(page) {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.keyboard.press('q');
  await page.waitForSelector('#relier:not([hidden]) #carte-page:not([hidden])');
  await parcours.capturer(page, '5-code-debout');
  const coupes = await page.evaluate(() =>
    [...document.querySelectorAll('#relier *')]
      .filter((element) => element.getBoundingClientRect().right > innerWidth)
      .map(({ id, tagName }) => id || tagName),
  );
  assert.deepEqual(coupes, [], 'coupé à droite');
  await page.click('#fermer-qr'); // refusé si la barre le couvre
  await page.waitForSelector('#relier', { state: 'hidden' });
}

/** Le chiffre de minuit a sa taille définitive dès qu'il se voit : la télé ne verrait pas la suite. */
async function verifierLaTailleDeMinuit(page) {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(async () => (await import('/ecran/minuit.mjs')).essayerMinuit());
  const taille = await page.waitForFunction(
    () =>
      document.querySelector('#scene-minuit.visible') &&
      getComputedStyle(document.querySelector('#minuit-chiffre')).fontSize,
  );
  assert.equal(await taille.jsonValue(), '151.2px', '21 % de la hauteur, voir minuit.css');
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
  await finirLaSoiree(page);
  await retirerDuMur(page);
  await verifierLesGrandesScenes(page);
  await verifierDebout(page);
  await verifierLaTailleDeMinuit(page);
} finally {
  await parcours.finir();
}
console.log(
  'bon : le code des invités arrive à la télé, et s’en va, sans attendre une photo ; une photo retirée aussi ; le mur et le sapin y sont complets, et minuit à sa taille ; tenu droit, rien n’est coupé',
);
