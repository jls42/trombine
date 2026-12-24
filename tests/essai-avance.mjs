// Un Wi-Fi bondé, comme au jour de l'an : tout finit par arriver, mais tard et dans le désordre. Ce que la personne attend passe
// d'abord, et ce qui a tardé sert quand même.
//
//   node tests/essai-avance.mjs <photo.jpg> <dossier de sortie> [mot du titre]

import assert from 'node:assert/strict';
import { setTimeout as attendre } from 'node:timers/promises';

import { Parcours, jouer } from './parcours.mjs';

const [photo, sortie, mot] = process.argv.slice(2);
const IMAGE_DE_THEME = /\/themes\/(?!_fonds)([^/]+)\//;
let parcours;

/** Retient ces fichiers en route. @returns {Promise<() => void>} ce qui les livre */
async function retenir(page, adresse) {
  const { promise: livraison, resolve: livrer } = Promise.withResolvers();
  await page.route(adresse, (route) => livraison.then(() => route.continue()).catch(() => {}));
  return livrer;
}

const ESSAIS = {
  'le détecteur met trente-cinq secondes à arriver : les visages sont trouvés quand même': async () => {
    let livraison; // « route » coupe le cache du navigateur : demandé une seconde fois, le fichier ne doit pas tarder encore
    const avant = (page) =>
      page.route('**/modeles/visages.tflite', async (route) => {
        livraison ??= attendre(35_000);
        await livraison;
        await route.continue();
      });
    const page = await parcours.telephone({ avant, attendreThemes: false });
    await parcours.photographier(page, photo, 70_000);
    assert.match(await page.textContent('#aide-retouche'), /visages trouvés/);
  },

  'photo prise avant la fin du premier thème : les autres attendent le modèle qui détoure les gens':
    async () => {
      const themes = new Set();
      let livrerLeTheme;
      let livrerLeModele;
      const avant = async (page) => {
        livrerLeTheme = await retenir(page, IMAGE_DE_THEME);
        livrerLeModele = await retenir(page, '**/modeles/personnes.tflite');
        page.on('request', (demande) => themes.add(IMAGE_DE_THEME.exec(demande.url())?.[1]));
      };
      const demandes = () => [...themes].filter(Boolean).length;
      const page = await parcours.telephone({ avant, attendreThemes: false });
      // Sans la liste des lieux, la photo garderait sa salle, et n'aurait pas besoin du modèle.
      await parcours.attendre(page, async () => (await import('/telephone/etat.mjs')).etat.fonds.length > 0);
      const modele = page.waitForRequest('**/modeles/personnes.tflite');
      await parcours.photographier(page, photo);
      await modele;
      assert.equal(demandes(), 1, 'un seul thème est en route');
      livrerLeTheme();
      await page.waitForSelector('#rangee-themes .choix', { state: 'attached' });
      await page.waitForTimeout(4000);
      assert.equal(demandes(), 1, 'le Wi-Fi est tout entier pour le modèle');
      livrerLeModele();
      await parcours.voyager(page);
      for (let i = 0; i < 100 && demandes() < 2; i++) await page.waitForTimeout(100);
      assert.ok(demandes() > 1, 'le modèle arrivé, les autres thèmes suivent');
    },
};

await jouer(ESSAIS, mot, async (essai) => {
  parcours = await Parcours.ouvrir({ sortie });
  try {
    await essai();
  } finally {
    await parcours.finir();
  }
});
