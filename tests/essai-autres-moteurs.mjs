// La page du téléphone ailleurs que dans Chrome : un invité a un iPhone, un autre a mis Firefox par défaut.
//
//   npx playwright-core install webkit firefox     une fois, environ 200 Mo
//   node tests/essai-autres-moteurs.mjs <photo.jpg> <dossier de sortie>

import assert from 'node:assert/strict';

import { devices, firefox, webkit } from 'playwright-core';

import { Parcours, attendreResultat } from './parcours.mjs';

const [photo, sortie] = process.argv.slice(2);
let parcours;
const MOTEURS = {
  'Safari (iPhone)': { moteur: webkit, appareil: devices['iPhone 15'] },
  // Playwright n'imite pas un téléphone dans Firefox : la taille et le toucher suffisent ici.
  Firefox: { moteur: firefox, appareil: { viewport: { width: 412, height: 800 }, hasTouch: true } },
};

/** La couleur du premier accessoire dessiné : le bonnet bleu doit l'être aussi dans Safari. */
const bleuSurLaPhoto = (page) =>
  page.evaluate(() => {
    const toile = document.querySelector('#toile');
    const { data } = toile.getContext('2d').getImageData(0, 0, toile.width, toile.height);
    let bleus = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 2] > 120 && data[i + 2] > data[i] * 1.8 && data[i + 2] > data[i + 1] * 1.2) bleus += 1;
    }
    return bleus / (data.length / 4);
  });

async function essayer(nom, appareil) {
  await parcours.soiree.regler('style', 'tout'); // le lutin, et son bonnet bleu, sont des images dessinées
  const page = await parcours.telephone({ appareil });
  await parcours.photographier(page, photo);
  assert.match(await page.textContent('#aide-retouche'), /visages? trouvés?/);
  await parcours.voyager(page);
  await parcours.capturer(page, `voyage ${nom}`);
  await page.locator('#rangee-fonds .choix', { hasText: 'Sans fond' }).click();
  await page.click('#onglet-accessoires');
  await page.locator('#rangee-accessoires .choix', { hasText: /^Lutin$/ }).click();
  await page.waitForTimeout(500);
  const avant = await bleuSurLaPhoto(page);
  await page.locator('#rangee-accessoires .choix', { hasText: 'bleu' }).click();
  await page.waitForTimeout(500);
  assert.ok((await bleuSurLaPhoto(page)) > avant + 0.003, 'la variante de couleur se voit');
  await parcours.capturer(page, `retouche ${nom}`);
  await page.click('#envoyer');
  await attendreResultat(page);
  assert.equal((await parcours.soiree.liste()).photos.length, 1);
  console.log(`bon : la page marche dans ${nom}`);
}

for (const [nom, { moteur, appareil }] of Object.entries(MOTEURS)) {
  parcours = await Parcours.ouvrir({ sortie });
  await parcours.navigateur.close();
  parcours.navigateur = await moteur.launch({ headless: true });
  try {
    await essayer(nom, appareil);
  } finally {
    await parcours.finir();
  }
}
