// Joue la soirée du début à la fin : le QR code, la photo, les thèmes, l'envoi, le diaporama.
//
//   node tests/essai-navigateur.mjs <dossier de photos> <dossier de sortie>
//
// Chaque photo passe par tous les thèmes : un thème mal décrit se verrait ici. Les images restent dans le
// dossier de sortie, à regarder après tout changement.

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

import { Parcours, attendreResultat } from './parcours.mjs';

const [source, sortie] = process.argv.slice(2);
const parcours = await Parcours.ouvrir({ sortie });
const { soiree } = parcours;

async function enregistrerThemes(page, fichier) {
  await parcours.attendre(page, async () => {
    const { themePret } = await import('/moteur/themes.mjs');
    const { etat } = await import('/telephone/etat.mjs');
    return etat.themes.every(themePret);
  });
  await parcours.voyager(page);
  const nombre = soiree.application.catalogue.themes.length;
  for (let theme = 0; theme < nombre; theme++) {
    await parcours.porterLeTheme(page, theme);
    const image = await page.evaluate(() => document.querySelector('#toile').toDataURL('image/jpeg', 0.9));
    const nom = `${path.parse(fichier).name}-theme${theme + 1}.jpg`;
    await fs.writeFile(path.join(sortie, nom), Buffer.from(image.split(',')[1], 'base64'));
  }
}

async function envoyer(page, fichier, rang) {
  await parcours.photographier(page, path.join(source, fichier));
  await enregistrerThemes(page, fichier);
  if (rang === 0) await parcours.capturer(page, 'tel-2-retouche');
  const aide = await page.textContent('#aide-retouche');
  await page.click('#envoyer');
  await attendreResultat(page);
  assert.equal((await soiree.liste()).photos.length, rang + 1);
  console.log(`${fichier} : ${aide.split('.')[0]}`);
}

/** Les envois que la page a refusés, depuis son ouverture. */
function ecouterLesRefus(page) {
  const refus = [];
  page.on('console', (m) => m.text().includes('Content Security Policy') && refus.push(m.text()));
  return refus;
}

/**
 * MediaPipe envoie ses statistiques à Google de temps en temps, et quand on ferme le détecteur : elles doivent être bloquées.
 * Un envoi qui passerait se verrait aussi à la fin, dans `parcours.finir()`.
 */
async function provoquerStatistiques(page, refus) {
  await page.evaluate(async () => {
    const { chargerDetecteur } = await import('/moteur/visages/detecteur.mjs');
    (await chargerDetecteur()).close();
  });
  for (let essai = 0; essai < 50 && refus.length === 0; essai++) await page.waitForTimeout(200);
  assert.ok(refus.length > 0, 'les statistiques de MediaPipe sont bloquées');
}

/** « Un souci ? » : la page que l'on ouvre quand quelque chose coince doit marcher, elle. */
async function ouvrirDiagnostic(page) {
  await page.click('#retour');
  await page.click('.souci a');
  await page.waitForFunction(() => document.querySelectorAll('#controles li').length > 3);
  await page.waitForTimeout(1500);
  await parcours.capturer(page, 'tel-4-diagnostic');
  console.log('diagnostic :', (await page.locator('#controles li').allTextContents()).join(' | '));
}

try {
  const ecran = await parcours.ecran();
  await ecran.waitForSelector('#relier:not([hidden])');
  await ecran.waitForTimeout(600);
  await parcours.capturer(ecran, 'ecran-1-qr');

  const telephone = await parcours.telephone();
  const refus = ecouterLesRefus(telephone);
  const securisee = await telephone.evaluate(() => isSecureContext);
  assert.equal(securisee, false, 'la page doit être non sécurisée, comme en vrai');
  await parcours.capturer(telephone, 'tel-1-accueil');
  await ecran.waitForSelector('#attente:not([hidden])');
  await parcours.capturer(ecran, 'ecran-2-attente');

  const fichiers = (await fs.readdir(source)).filter((nom) => /\.jpe?g$/i.test(nom)).sort();
  for (const [rang, fichier] of fichiers.entries()) {
    const debut = Date.now();
    await envoyer(telephone, fichier, rang);
    if (rang > 0) continue;
    await parcours.capturer(telephone, 'tel-3-envoi');
    await ecran.waitForSelector('.plan.visible img');
    console.log(`de la prise à l'écran : ${Date.now() - debut} ms`);
    await ecran.waitForTimeout(1800);
    await parcours.capturer(ecran, 'ecran-3-photo');
  }
  await provoquerStatistiques(telephone, refus);
  await ouvrirDiagnostic(telephone);
} finally {
  await parcours.finir();
}
console.log('bon : du QR code au diaporama, sans rien envoyer sur Internet');
