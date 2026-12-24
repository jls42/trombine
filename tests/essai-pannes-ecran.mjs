// Les maladresses et les pannes d'une soirée, côté grand écran : programme qui redémarre, double-clic, photo
// qui arrive au mauvais moment… Aucune ne doit effacer ou montrer une photo par erreur.
//
//   node tests/essai-pannes-ecran.mjs <photo.jpg> <dossier de sortie> [mot du titre]

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

import { Parcours, jouer } from './parcours.mjs';

const [photo, sortie, mot] = process.argv.slice(2);
const image = await fs.readFile(photo);
let parcours;
let soiree;

const nombre = async () => (await soiree.liste()).photos.length;

/** La même page, telle que l'appli Android l'ouvre : ni clavier, ni bureau. */
async function dansLAppli() {
  const page = await parcours.ecran({ width: 839, height: 412 });
  await page.goto('about:blank'); // sinon « #photos » ne rechargerait pas la page
  await page.goto(`http://localhost:${soiree.port}/ecran#photos`);
  await page.waitForSelector('#relier', { state: 'hidden' });
  return page;
}

/** Les messages que l'on voit, sans leurs espaces insécables. */
const messages = async (page) =>
  (await page.locator('#messages > output:visible').allInnerTexts()).join().replaceAll('\u00a0', ' ');

/** Une copie du dossier, comme la fait qui remet des photos : le programme en a peut-être refait un, plus rien ne se renomme. */
const remettre = (depuis, vers) => fs.cp(depuis, vers, { recursive: true });

const ESSAIS = {
  'le diaporama reprend après une panne du programme': async () => {
    for (let i = 0; i < 4; i++) await soiree.envoyer({ corps: image });
    await soiree.regler('affichage', 'une');
    await soiree.regler('duree', '5');
    const page = await parcours.diaporama();
    await page.waitForSelector('.plan.visible img');
    await soiree.arreter();
    await page.waitForTimeout(12_000);
    await soiree.demarrer();
    const vues = new Set();
    for (let i = 0; i < 26; i++) {
      await page.waitForTimeout(1000);
      vues.add(await page.getAttribute('.plan.visible img', 'src').catch(() => null));
    }
    vues.delete(null);
    assert.equal(vues.size, 4, 'les quatre photos défilent de nouveau');
  },

  // Sur un PC, surtout pas « relance Trombine » : un dossier neuf aurait de nouveaux codes, et les téléphones oublieraient les
  // photos qui attendent.
  'le disque de la soirée manque, puis le programme s’arrête : l’écran dit quoi faire, sur un PC et dans l’appli':
    async () => {
      await soiree.envoyer({ corps: image });
      const pages = [await parcours.diaporama(), await dansLAppli()];
      for (const page of pages) await page.waitForSelector('.plan.visible img');
      const direQuoiFaire = async (panne, attendus, nom) => {
        for (const [rang, page] of pages.entries()) {
          await page.waitForSelector(panne, { timeout: 20_000 });
          assert.match(await messages(page), attendus[rang]);
          for (const [width, height] of [page.viewportSize(), { width: 412, height: 839 }].map(
            Object.values,
          )) {
            await page.setViewportSize({ width, height });
            await parcours.capturer(page, `${nom}-${rang}-${width}`);
          }
        }
      };
      await fs.rename(soiree.dossier, `${soiree.dossier}-absent`);
      await direQuoiFaire(
        '#illisible',
        [
          /^Le programme n'arrive plus à lire les photos\. Remets le dossier « Trombine » à sa place\.$/,
          /^Le programme n'arrive plus à lire les photos\. Quitte Trombine, puis rouvre-le\.$/,
        ],
        'disque-absent',
      );
      await fs.rename(`${soiree.dossier}-absent`, soiree.dossier);
      for (const page of pages) await page.waitForSelector('#illisible', { state: 'hidden' });
      assert.equal(await nombre(), 1);
      await soiree.arreter();
      await direQuoiFaire(
        '#panne',
        [
          /^Le programme s'est arrêté\. Double-clique sur « Trombine », sur le bureau, pour le relancer\.$/,
          /^Le programme s'est arrêté\. Quitte Trombine, puis rouvre-le\.$/,
        ],
        'programme-arrete',
      );
      await soiree.demarrer();
      for (const page of pages) await page.waitForSelector('#panne', { state: 'hidden' });
    },

  'écran ouvert alors que le disque manque déjà : il le dit aussi, et « Quitter » marche': async () => {
    await fs.rename(soiree.dossier, `${soiree.dossier}-absent`);
    const page = await parcours.ecran();
    await page.waitForSelector('#illisible', { timeout: 30_000 });
    await page.keyboard.press('e');
    await page.click('#fin-quitter');
    await page.waitForSelector('#adieu:not([hidden])');
    await fs.rename(`${soiree.dossier}-absent`, soiree.dossier);
  },

  'le dossier des photos disparaît : l’écran dit de les remettre, et la photo suivante arrive': async () => {
    const photos = path.join(soiree.dossier, 'photos');
    for (let i = 0; i < 2; i++) await soiree.envoyer({ corps: image });
    const page = await parcours.diaporama();
    await page.waitForSelector('.plan.visible img');
    await fs.rename(photos, `${photos}-ailleurs`);
    await page.waitForSelector('#dossier-refait');
    assert.match(
      await messages(page),
      /en voilà un vide \(touche E\)\. Pour revoir les anciennes, mets-y les photos, pas leur dossier/,
    );
    await parcours.capturer(page, 'dossier-refait');
    assert.equal((await soiree.envoyer({ corps: image })).status, 201);
    await page.waitForSelector('.plan.visible img');
    await remettre(`${photos}-ailleurs`, photos);
    await parcours.attendre(page, async () => (await import('/ecran/etat.mjs')).etat.photos.size === 3);
  },

  'la fin de soirée ne propose pas d’effacer les photos': async () => {
    await soiree.envoyer({ corps: image });
    const page = await parcours.ecran();
    await page.keyboard.press('e');
    const boutons = await page.locator('#fin button:visible').allInnerTexts();
    assert.deepEqual(boutons, [
      'Ouvrir le dossier des photos',
      'Quitter, en gardant les photos',
      'Revenir aux photos',
    ]);
    await page.click('#fin-garder');
    await page.waitForSelector('#fin:not([open])', { state: 'hidden' });
    assert.equal(await nombre(), 1);
  },

  '« Retirer » n’efface que la photo visée, même si une autre arrive': async () => {
    const envoyer = async () => (await (await soiree.envoyer({ corps: image })).json()).id;
    const presentes = async () => (await soiree.liste()).photos.map(({ id }) => id);
    const aLEcran = (page) => page.getAttribute('.plan.visible img', 'src');
    const visee = await envoyer();
    const page = await parcours.diaporama();
    await page.waitForSelector(`.plan.visible img[src$="${visee}"]`);
    await page.waitForTimeout(3000);
    await page.keyboard.press('Delete');
    const arrivee = await envoyer(); // elle attend que la question soit tranchée
    await page.waitForTimeout(2200);
    assert.ok((await aLEcran(page)).endsWith(visee));
    await page.keyboard.press('Delete');
    await page.waitForTimeout(800);
    assert.deepEqual(await presentes(), [arrivee]);

    await envoyer();
    await page.waitForTimeout(4000);
    await page.keyboard.press('Delete');
    await page.waitForTimeout(900);
    await page.keyboard.press('ArrowRight'); // une autre photo : la demande ne vaut plus
    await page.waitForTimeout(900);
    await page.keyboard.press('Delete');
    await page.waitForTimeout(600);
    assert.equal((await presentes()).length, 2, 'rien n’est effacé');
  },

  'une photo retirée pendant que le mur se prépare n’y entre pas': async () => {
    const ids = [];
    for (let i = 0; i < 12; i++) ids.push((await (await soiree.envoyer({ corps: image })).json()).id);
    const page = await parcours.diaporama();
    await page.waitForSelector('.plan.visible');
    await page.route('**/photos/*', async (route) => {
      await new Promise((ok) => setTimeout(ok, 250));
      await route.continue();
    });
    await page.keyboard.press('m');
    await page.waitForTimeout(150);
    for (const id of ids.slice(-3)) await soiree.application.album.retirer(id);
    await page.waitForSelector('#scene-mur.visible');
    await page.waitForTimeout(1500);
    for (const id of ids.slice(-3)) assert.equal(await page.locator(`[data-photo="${id}"]`).count(), 0);
  },

  'Espace reste la pause après un clic sur « Retirer »': async () => {
    for (let i = 0; i < 2; i++) await soiree.envoyer({ corps: image });
    const page = await parcours.diaporama();
    await page.waitForSelector('.plan.visible');
    await page.waitForTimeout(1500);
    await page.mouse.move(300, 300);
    await page.click('#b-retirer');
    await page.waitForTimeout(900);
    await page.click('#b-retirer');
    await page.waitForTimeout(900);
    assert.equal(await nombre(), 1);
    await page.keyboard.press(' ');
    assert.equal(await page.isVisible('#pause'), true);
    await page.waitForTimeout(900);
    await page.keyboard.press(' ');
    await page.waitForTimeout(500);
    assert.equal(await nombre(), 1, 'Espace n’a rien effacé');
  },

  'sur le mur, « Retirer » explique quoi faire ; verrouillé, un clic aussi': async () => {
    for (let i = 0; i < 5; i++) await soiree.envoyer({ corps: image });
    const page = await parcours.diaporama();
    await page.waitForSelector('.plan.visible');
    await page.keyboard.press('m');
    await page.waitForSelector('#scene-mur.visible');
    await page.keyboard.press('Delete');
    assert.match(await page.textContent('#annonce'), /en grand/);
    await page.keyboard.down('v');
    await page.waitForTimeout(2800);
    await page.keyboard.up('v');
    await page.waitForTimeout(3800);
    assert.equal(await page.isHidden('#annonce'), true);
    await page.mouse.click(400, 300);
    assert.match(await page.textContent('#annonce'), /bloquées/);
  },

  '« Quitter » arrête le programme et dit au revoir': async () => {
    const page = await parcours.ecran();
    await page.keyboard.press('e');
    await page.click('#fin-quitter');
    await page.waitForSelector('#adieu:not([hidden])');
    await page.waitForTimeout(1500);
    assert.equal(await page.isVisible('#relier'), false);
  },

  'à l’ouverture, le QR code reste, même si un téléphone est déjà passé': async () => {
    await soiree.envoyer({ corps: image });
    const page = await parcours.ecran();
    await page.waitForSelector('#carte-page:not([hidden])');
    await page.waitForTimeout(3000);
    assert.equal(await page.isVisible('#qr'), true);
    await soiree.envoyer({ corps: image });
    await page.waitForSelector('#relier', { state: 'hidden' });
  },

  'la pause se voit, et une photo qui arrive chasse le QR code': async () => {
    await soiree.envoyer({ corps: image });
    const page = await parcours.diaporama();
    await page.waitForSelector('#scenes:not([hidden])');
    await page.keyboard.press(' ');
    assert.equal(await page.isVisible('#pause'), true);
    await soiree.envoyer({ corps: image });
    await page.waitForFunction(() => document.querySelector('#pause').textContent.includes('1 nouvelle'));
    await page.keyboard.press(' ');
    assert.equal(await page.isVisible('#pause'), false);
    await page.keyboard.press('q');
    await page.waitForSelector('#relier:not([hidden])');
    await soiree.envoyer({ corps: image });
    await page.waitForSelector('#relier', { state: 'hidden' });
  },
};

await jouer(ESSAIS, mot, async (essai) => {
  parcours = await Parcours.ouvrir({ sortie });
  soiree = parcours.soiree;
  try {
    await essai();
  } finally {
    await parcours.finir();
  }
});
