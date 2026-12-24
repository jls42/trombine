// Les maladresses d'une soirée, sur le téléphone : « Retour », appui trop rapide, plusieurs onglets… Aucune ne doit
// perdre une photo, ni en montrer ou en effacer une par erreur.
//
//   node tests/essai-maladresses.mjs <photo.jpg> <dossier de sortie> [mot du titre]

import assert from 'node:assert/strict';
import { setTimeout as attendre } from 'node:timers/promises';

import { Atelier } from './couleurs.mjs';
import { attendreReserveVide, couper, enReserve, retablir, toucherDeuxFois } from './doigt.mjs';
import { Parcours, attendreResultat, jouer } from './parcours.mjs';

const [photo, sortie, mot] = process.argv.slice(2);
let parcours;
let soiree;

const nombre = async () => (await soiree.liste()).photos.length;

const ESSAIS = {
  '« Retour » ramène à l’accueil, et la photo se reprend': async () => {
    const page = await parcours.telephone();
    await parcours.photographier(page, photo);
    await page.goBack();
    await page.waitForSelector('#accueil:not([hidden])');
    await page.click('#reprendre');
    await page.click('#envoyer');
    await attendreResultat(page);
    await page.goBack();
    await page.waitForSelector('#accueil:not([hidden])');
    assert.equal(await page.isHidden('#reprendre'), true, 'envoyée, elle n’est plus à reprendre');
    assert.equal(await nombre(), 1);
  },

  'retirer une photo pendant une coupure ne change rien à ce que dit la suivante': async () => {
    const page = await parcours.telephone();
    await parcours.photographier(page, photo);
    await page.click('#envoyer');
    await attendreResultat(page);
    await page.route('**/api/t/**/envois/**', async (route) => {
      await attendre(4000);
      await route.abort().catch(() => {});
    });
    await toucherDeuxFois(page, '#retirer');
    await page.click('#retour');
    await parcours.photographier(page, photo);
    await page.click('#envoyer');
    await attendreResultat(page);
    await page.waitForTimeout(5000);
    assert.equal(await page.textContent('#resultat'), "C'est envoyé ! Elle passera à l'écran.");
    assert.equal(await page.isVisible('#retirer'), true);
  },

  '« Envoyer » touché trop tôt ne renvoie pas la photo d’avant': async () => {
    const page = await parcours.telephone();
    await parcours.photographier(page, photo);
    await page.click('#envoyer');
    await attendreResultat(page);
    await toucherDeuxFois(page, '#retirer');
    await attendreResultat(page, 'Photo effacée.');
    // Un téléphone lent : la nouvelle photo met deux secondes à s'ouvrir.
    await page.evaluate(() => {
      const decoder = HTMLImageElement.prototype.decode;
      HTMLImageElement.prototype.decode = async function decode() {
        await new Promise((ok) => setTimeout(ok, 2000));
        return decoder.call(this);
      };
    });
    await page.setInputFiles('#appareil', photo);
    await page.waitForTimeout(900);
    assert.equal(await page.isDisabled('#envoyer'), true);
    await page.click('#envoyer', { force: true });
    await page.waitForTimeout(300);
    assert.equal(await nombre(), 0, 'la photo retirée ne revient pas');
    await page.waitForSelector('#envoyer:not([disabled])');
    await page.click('#envoyer');
    await attendreResultat(page);
    assert.equal(await nombre(), 1);
  },

  'retirée dans un onglet, une photo en attente ne repart pas d’un autre': async () => {
    const page = await parcours.telephone();
    await couper(page);
    await parcours.photographier(page, photo);
    await page.click('#envoyer');
    await page.waitForSelector('#reessayer:not([hidden])', { timeout: 60_000 });
    const autre = await page.context().newPage();
    await couper(autre);
    await autre.goto(page.url());
    await autre.waitForSelector('#liste-en-attente li');
    await toucherDeuxFois(autre, '#liste-en-attente .petit:last-child');
    await autre.waitForSelector('#en-attente', { state: 'hidden' });
    await retablir(page);
    await page.waitForSelector('#en-attente', { state: 'hidden', timeout: 20_000 });
    await page.waitForTimeout(1000);
    assert.equal(await nombre(), 0);
  },

  'retirée ailleurs pendant une coupure, « Réessayer » ne la ressuscite pas': async () => {
    const page = await parcours.telephone();
    await couper(page);
    await parcours.photographier(page, photo);
    await page.click('#envoyer');
    await page.waitForSelector('#reessayer:not([hidden])', { timeout: 60_000 });
    const autre = await page.context().newPage();
    await autre.route('**/api/t/**', (route) =>
      route.request().url().endsWith('/etat') ? route.continue() : route.abort(),
    );
    await autre.goto(page.url());
    await autre.waitForSelector('#liste-en-attente li');
    await toucherDeuxFois(autre, '#liste-en-attente .petit:last-child');
    await autre.waitForSelector('#retraits:not([hidden])');
    await autre.close(); // le PC n'a rien su de ce retrait
    await retablir(page);
    await page.click('#reessayer').catch(() => {});
    await attendreReserveVide(page);
    assert.deepEqual([await nombre(), await enReserve(page)], [0, 0], 'ni sur le PC, ni dans le téléphone');
  },

  'ouvrir le lien des invités ne perd pas les photos en attente': async () => {
    await soiree.regler('invites', true);
    const page = await parcours.telephone();
    await couper(page);
    await parcours.photographier(page, photo);
    await page.click('#envoyer');
    await page.waitForSelector('#reessayer:not([hidden])', { timeout: 60_000 });
    const invite = await page.context().newPage();
    await invite.goto((await soiree.application.liaison.adresse()).invites);
    await invite.waitForTimeout(2500);
    assert.equal(await invite.isHidden('#en-attente'), true, 'ce ne sont pas ses photos');
    await soiree.regler('invites', false);
    await invite.waitForFunction(() => /fermées/.test(document.querySelector('#liaison').textContent));
    await retablir(page);
    await page.waitForSelector('#liste-envoyees li', { state: 'attached', timeout: 20_000 });
    assert.equal(await nombre(), 1);
  },

  '« Retirer » touché une fois ne reste pas armé pour la photo suivante': async () => {
    const page = await parcours.telephone();
    await parcours.photographier(page, photo);
    await page.click('#envoyer');
    await attendreResultat(page);
    await page.click('#retirer');
    await page.click('#retour');
    await parcours.photographier(page, photo);
    await page.click('#envoyer');
    await attendreResultat(page);
    assert.equal(await page.textContent('#retirer'), 'Retirer cette photo');
    await page.waitForTimeout(600);
    await page.click('#retirer');
    await page.waitForTimeout(600);
    assert.equal(await nombre(), 2);
  },

  'la page fermée par Android derrière l’appareil photo dit que la photo est perdue': async () => {
    const page = await parcours.telephone();
    const accueil = (autre) => autre.textContent('#aide-accueil');
    const ouvrir = () => Promise.all([page.waitForEvent('filechooser'), page.click('#accueil .geant')]);
    const [appareil] = await ouvrir();
    await appareil.setFiles(photo);
    await page.waitForSelector('#retouche:not([hidden])');
    await page.goBack();
    await ouvrir();
    await page.waitForTimeout(300);
    const adresse = page.url();
    const relancee = await page.context().newPage(); // Android a tout oublié de l'onglet
    await page.close();
    await relancee.goto(adresse);
    await relancee.waitForSelector('#aide-accueil.importante');
    assert.match(await accueil(relancee), /manqué de mémoire/);
    await parcours.capturer(relancee, 'photo-perdue');
    await relancee.reload(); // comme le lien de l'image figée que Chrome montre d'abord
    await relancee.waitForSelector('#aide-accueil.importante');
    await relancee.click('h1');
    await relancee.waitForTimeout(300);
    await relancee.reload();
    await relancee.waitForTimeout(1500);
    assert.doesNotMatch(await accueil(relancee), /mémoire/, 'lu : il ne revient pas');
  },

  'trois photos de suite par le vrai bouton : la mémoire rendue, les visages sont toujours trouvés':
    async () => {
      const page = await parcours.telephone();
      for (const bouton of ['#accueil .geant', '#suivante', '#suivante']) {
        const [appareil] = await Promise.all([page.waitForEvent('filechooser'), page.click(bouton)]);
        await page.waitForTimeout(700); // le temps de l'alléger
        await appareil.setFiles(photo);
        await page.waitForFunction(() =>
          /trouvés/.test(document.querySelector('#aide-retouche').textContent),
        );
        await parcours.voyager(page);
        await page.click('#envoyer');
        await attendreResultat(page);
      }
      assert.equal(await nombre(), 3);
    },

  'appareil photo annulé : l’écran d’attente s’efface tout seul, même si Android ne le dit pas': async () => {
    const page = await parcours.telephone();
    const ouvrir = () => Promise.all([page.waitForEvent('filechooser'), page.click('#accueil .geant')]);
    await ouvrir();
    assert.equal(await page.isVisible('#patience'), true);
    await parcours.capturer(page, 'patience');
    await page.evaluate(() => dispatchEvent(new Event('focus'))); // de retour sur la page
    await page.waitForSelector('#patience', { state: 'hidden', timeout: 5000 });
    await page.evaluate(async () => (await import('/telephone/patience.mjs')).patienter());
    await page.click('#rien-ne-vient');
    assert.equal(await page.isHidden('#patience'), true);
    await parcours.photographier(page, photo);
    assert.equal(await page.isVisible('#retouche'), true);
  },

  'détection en panne : un visage déjà placé à la main suffit': async () => {
    const avant = (page) =>
      page.route('**/vendor/mediapipe/**', async (route) => {
        await attendre(2500);
        await route.abort().catch(() => {});
      });
    const page = await parcours.telephone({ avant });
    await page.setInputFiles('#appareil', photo);
    await page.waitForSelector('#envoyer:not([disabled])');
    await page.click('#ajouter');
    await page.waitForFunction(() =>
      /pas pu chercher/.test(document.querySelector('#aide-retouche').textContent),
    );
    const visages = await page.evaluate(async () => (await import('/telephone/etat.mjs')).etat.poses.length);
    assert.equal(visages, 1);
  },

  'personne n’est trouvé : la photo garde sa salle, et le téléphone dit pourquoi': async () => {
    const page = await parcours.telephone();
    const { image } = await (await Atelier.ouvrir(parcours.navigateur)).photo();
    const aide = (mots) =>
      page.waitForFunction(
        (attendus) => document.querySelector('#aide-retouche').textContent.includes(attendus),
        mots,
        { timeout: 30_000 },
      );
    const choisirUnLieu = (nom) => page.locator('#rangee-fonds .choix', { hasText: nom }).click();
    await parcours.photographier(page, { name: 'vide.jpg', mimeType: 'image/jpeg', buffer: image });
    await page.click('#onglet-fonds');
    await choisirUnLieu('Pôle Nord');
    await aide('Personne n’a été trouvé');
    await page.click('#ajouter');
    await aide('la photo garde sa salle');
    await page.click('#onglet-fonds');
    await choisirUnLieu('Grand sapin');
    await aide('la photo garde sa salle');
    const vide = await page.evaluate(async () => (await import('/telephone/etat.mjs')).etat.gens);
    assert.equal(vide, null, 'il ne resterait que le décor');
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
