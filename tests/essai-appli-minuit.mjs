// Minuit dans l'appli Android, dont la télé ne reçoit que des images : elles changent jusqu'à la bonne année, le 31 comme
// pendant l'essai demandé dans les réglages du téléphone.
//
//   node tests/essai-appli-minuit.mjs <dossier de sortie>

import assert from 'node:assert/strict';

import { Parcours } from './parcours.mjs';

const [sortie] = process.argv.slice(2);
const parcours = await Parcours.ouvrir({ sortie });
const { soiree } = parcours;
const TELE = { width: 1920, height: 1080 };

/** Ce que l'appli fait sur la page de la télé : elle prend une image 1,6 s après l'annonce, voir EcranVirtuel.java. */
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

async function ouvrirDansLAppli(page) {
  await page.goto('about:blank');
  await page.goto(`http://localhost:${soiree.port}/ecran#photos`);
  await page.waitForSelector('#attente:not([hidden])');
}

const images = (page) => page.evaluate(() => globalThis.images.map(({ texte }) => texte));

/** Ce qui se voit du compte à rebours et du souhait : 0 pour rien, 1 pour tout, entre les deux pendant un fondu. */
const visibles = (page) =>
  page.$$eval('#scene-minuit .decompte, #scene-minuit .souhait', (blocs) =>
    blocs.map((bloc) => Number(getComputedStyle(bloc).opacity)),
  );

/** Chaque image reste vraie jusqu'à la suivante, et la bonne année arrive à minuit, pas avant. */
async function leTrenteEtUn() {
  const page = await parcours.ecran(TELE, async (vierge) => {
    await vierge.clock.install({ time: new Date(2026, 11, 31, 23, 58, 50) });
    await vierge.addInitScript(photographierCommeLAppli);
  });
  await ouvrirDansLAppli(page);
  await page.clock.runFor(85_000);
  assert.deepEqual(await images(page), [
    'Minuit dans moins d’une minute',
    'Minuit dans moins de 30 secondes',
    'Tous ensemble ! 10, 9, 8…',
    'Bonne année 2027',
  ]);
  assert.equal(await page.evaluate(() => globalThis.images.at(-1).secondes), 0, 'à minuit pile');
  await page.close();
}

/** Le téléphone et la télé sont deux pages de la même appli : l'essai demandé sur l'une se joue sur les deux. */
async function lEssai() {
  const telephone = await parcours.ecran({ width: 412, height: 915 });
  await ouvrirDansLAppli(telephone);
  const tele = await telephone.context().newPage();
  await tele.setViewportSize(TELE);
  await tele.addInitScript(photographierCommeLAppli);
  await ouvrirDansLAppli(tele);
  await telephone.mouse.move(200, 400); // la barre se montre au premier geste
  await telephone.click('#b-reglages', { timeout: 5000 });
  await telephone.click('text=Voir l’essai');
  await telephone.waitForSelector('#scene-minuit.visible');
  await tele.waitForSelector('#scene-minuit.voeux', { timeout: 25_000 });
  assert.deepEqual(
    await visibles(tele),
    [0, 1],
    'sans fondu : un téléphone très occupé le photographierait au milieu',
  );
  await tele.waitForTimeout(2000);
  await parcours.capturer(tele, '1-essai-sur-la-tele');
  const recues = await images(tele);
  assert.equal(recues.length, 2, `quinze secondes, deux images : ${recues.join(' | ')}`);
  assert.equal(recues[0], 'Tous ensemble ! 10, 9, 8…');
  assert.match(recues[1], /^Bonne année \d{4}$/);
}

try {
  await soiree.regler('fete', 'jour-de-l-an');
  await Promise.all([leTrenteEtUn(), lEssai()]);
} finally {
  await parcours.finir();
}
console.log('bon : le compte à rebours avance aussi sur la télé de l’appli, le 31 comme à l’essai');
