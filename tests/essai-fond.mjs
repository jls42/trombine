// « Avec un fond » ou « Sans fond » : le choix se fait avant la photo comme après, et il tient.
//
//   node tests/essai-fond.mjs <photo.jpg> <dossier de sortie> [mot du titre]

import assert from 'node:assert/strict';
import path from 'node:path';
import { setTimeout as attendre } from 'node:timers/promises';

import { Parcours, attendreResultat, jouer } from './parcours.mjs';

const [photo, sortie, mot] = process.argv.slice(2);
const PORTRAIT = path.join(import.meta.dirname, 'photos', 'portrait.jpg');
let parcours;

/** Ce que la page sait de la photo en cours. */
const photoEnCours = (page) =>
  page.evaluate(async () => {
    const { etat } = await import('/telephone/etat.mjs');
    return { fond: etat.fond?.id ?? null, decoupee: Boolean(etat.gens), sansFond: etat.sansFond };
  });

const enfonce = (page, bouton) => page.getAttribute(bouton, 'aria-pressed');

/** La part des pixels de la photo prise qu'on retrouve dans une image : l'aperçu, ou celle que le PC a reçue. */
async function garde(page, recue) {
  const adresse = recue && `data:image/jpeg;base64,${recue.toString('base64')}`;
  return page.evaluate(async (image) => {
    const { etat } = await import('/telephone/etat.mjs');
    if (etat.source) globalThis.prise = { source: etat.source, marge: etat.marge }; // envoyée, la page l'oublie
    const { source, marge } = globalThis.prise;
    const vue = new Image();
    vue.src = image ?? document.querySelector('#toile').toDataURL('image/jpeg', 0.95);
    await vue.decode();
    const lire = (dessin, y) => {
      const toile = new OffscreenCanvas(200, 150);
      const reduit = toile.getContext('2d');
      reduit.drawImage(dessin, 0, y, source.width, source.height, 0, 0, 200, 150);
      return reduit.getImageData(0, 55, 200, 45).data; // entre la guirlande et la neige du cadre
    };
    const [avant, apres] = [lire(source, 0), lire(vue, marge)];
    const proches = avant.filter((valeur, i) => Math.abs(valeur - apres[i]) < 12);
    return proches.length / avant.length;
  }, adresse);
}

const ESSAIS = {
  'choisi à l’accueil, « Sans fond » laisse la photo entière, jusque sur le PC': async () => {
    const page = await parcours.telephone();
    assert.equal(await enfonce(page, '#avec-fond'), 'true', 'au départ, on change de lieu');
    await page.click('#sans-fond');
    await parcours.capturer(page, 'fond-accueil');
    await parcours.photographier(page, photo);
    await page.waitForTimeout(1500);
    assert.deepEqual(await photoEnCours(page), { fond: null, decoupee: false, sansFond: true });
    assert.ok((await garde(page)) > 0.8, 'la salle est toujours là');
    await parcours.capturer(page, 'fond-sans');
    await page.click('#envoyer');
    await attendreResultat(page);
    const [{ id }] = (await parcours.soiree.liste()).photos;
    const recue = await parcours.soiree.pc(`/photos/${id}`);
    assert.ok((await garde(page, Buffer.from(await recue.arrayBuffer()))) > 0.8, 'et sur le grand écran');
  },

  'le choix tient : photo suivante, thème choisi en direct, page fermée par Android': async () => {
    const page = await parcours.telephone();
    await page.click('#sans-fond');
    await parcours.photographier(page, photo);
    await parcours.porterLeTheme(page, 1); // comme dans la rangée du direct
    assert.equal((await photoEnCours(page)).fond, null);
    await page.reload();
    await page.waitForSelector('#rangee-themes .choix', { state: 'attached' });
    assert.equal(await enfonce(page, '#sans-fond'), 'true');
    await parcours.photographier(page, photo);
    assert.equal((await photoEnCours(page)).fond, null);
  },

  'la pastille enlève le fond et le remet, sans perdre le lieu': async () => {
    const page = await parcours.telephone();
    await parcours.photographier(page, photo);
    await parcours.voyager(page);
    assert.match(await page.textContent('#aide-retouche'), /Quelque chose a disparu.*Touche «.Fond.»/);
    // Un lieu sombre : certains ressemblent trop à la salle pour les distinguer d'elle, pixel par pixel.
    await page.locator('#rangee-fonds .choix', { hasText: 'Aurore boréale' }).click();
    await page.waitForTimeout(1000);
    const { fond } = await photoEnCours(page);
    assert.ok((await garde(page)) < 0.6, 'dans un autre lieu');
    await page.click('#fond');
    await page.waitForTimeout(400);
    assert.equal(await enfonce(page, '#fond'), 'false');
    assert.ok((await garde(page)) > 0.8, 'la vraie salle revient');
    assert.match(await page.textContent('#aide-retouche'), /reste entière/);
    await page.click('#fond');
    await page.waitForTimeout(800);
    assert.equal((await photoEnCours(page)).fond, fond);
    assert.ok((await garde(page)) < 0.6);
    await page.locator('#rangee-fonds .choix', { hasText: 'Sans fond' }).click();
    await page.locator('#rangee-fonds .choix', { hasText: 'Surprise' }).click();
    await page.waitForTimeout(800);
    assert.match(await page.textContent('#aide-retouche'), /^Choisis un lieu, ou «.Sans fond.»/);
    assert.notEqual((await photoEnCours(page)).fond, null, 'dans les lieux, « Surprise » en demande un');
  },

  'une seule personne, touchée : la phrase ne nomme plus « Fond », caché à ce moment-là': async () => {
    const page = await parcours.telephone();
    await parcours.photographier(page, PORTRAIT);
    await parcours.voyager(page);
    assert.match(await page.textContent('#aide-retouche'), /Touche «.Fond.»/);
    const { x, y, width, height } = await page.locator('#toile').boundingBox();
    await page.touchscreen.tap(x + width / 2, y + height * 0.4);
    await page.waitForSelector('#fond', { state: 'hidden' });
    assert.match(await page.textContent('#aide-retouche'), /^Glisse-le au doigt/);
  },

  'le lieu choisi disparaît du PC : la photo suivante en tire un autre': async () => {
    const page = await parcours.telephone();
    await parcours.photographier(page, photo);
    await page.locator('#rangee-fonds .choix', { hasText: 'Chez le père Noël' }).click();
    await parcours.voyager(page);
    await parcours.soiree.regler('sansPereNoel', true);
    await page.waitForFunction(
      () => !/père Noël/.test(document.querySelector('#rangee-fonds').textContent),
      null,
      {
        timeout: 30_000,
      },
    );
    assert.equal((await photoEnCours(page)).fond, null, 'il n’en reste rien');
    await parcours.photographier(page, photo);
    await parcours.voyager(page);
    assert.notEqual((await photoEnCours(page)).fond, null);
  },

  'enlevé pendant le découpage, le fond ne revient pas tout seul': async () => {
    const avant = (page) =>
      page.route('**/modeles/personnes.tflite', async (route) => {
        await attendre(2500);
        await route.continue().catch(() => {});
      });
    const page = await parcours.telephone({ avant });
    await parcours.photographier(page, photo);
    await page.waitForFunction(() => /magie/.test(document.querySelector('#attente').textContent));
    await page.click('#fond');
    await page.waitForSelector('#attente', { state: 'hidden', timeout: 30_000 });
    await page.waitForTimeout(1500);
    assert.equal((await photoEnCours(page)).fond, null);
    assert.ok((await garde(page)) > 0.8);
    assert.doesNotMatch(await page.textContent('#aide-retouche'), /détacher/);
  },

  'la page du direct, à une autre adresse, reprend le choix': async () => {
    const page = await parcours.telephone();
    await page.goto(`${page.url()}?sansfond=true`);
    await page.waitForSelector('#rangee-themes .choix', { state: 'attached' });
    assert.equal(await enfonce(page, '#sans-fond'), 'true');
    assert.equal(
      new URL(page.url()).search,
      '',
      'une seule fois : ensuite, c’est le choix fait ici qui compte',
    );
    await page.click('#avec-fond');
    await page.reload();
    await page.waitForSelector('#rangee-themes .choix', { state: 'attached' });
    assert.equal(await enfonce(page, '#avec-fond'), 'true');
    await parcours.photographier(page, photo);
    await parcours.voyager(page);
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
