// Les pannes d'une soirée, côté téléphone : Wi-Fi coupé, PC muet ou qui redémarre, réponse perdue, disque plein…
// Aucune ne doit perdre une photo, ni en montrer une retirée.
//
//   node tests/essai-pannes-telephone.mjs <photo.jpg> <dossier de sortie> [mot du titre]

import assert from 'node:assert/strict';

import { attendreReserveVide, couper, enReserve, retablir, toucherDeuxFois } from './doigt.mjs';
import { Parcours, attendreResultat, jouer } from './parcours.mjs';

const [photo, sortie, mot] = process.argv.slice(2);
let parcours;
let soiree;

const nombre = async () => (await soiree.liste()).photos.length;

/** Tout ce que dit la vue d'envoi pendant ce temps : une phrase effacée au bout de quelques millièmes compte aussi. */
const phrases = (page, duree) =>
  page.evaluate(async (ms) => {
    const resultat = document.querySelector('#resultat');
    const dites = new Set([resultat.textContent]);
    const oeil = new MutationObserver(() => dites.add(resultat.textContent));
    oeil.observe(resultat, { childList: true, characterData: true, subtree: true });
    await new Promise((ok) => setTimeout(ok, ms));
    oeil.disconnect();
    return [...dites];
  }, duree);

/** Le programme s'arrête pendant l'envoi : la page attend, sa photo avec elle. */
async function rester(page) {
  await parcours.photographier(page, photo);
  await soiree.arreter();
  await page.click('#envoyer');
  await page.waitForSelector('#reessayer:not([hidden])', { timeout: 60_000 });
  await page.waitForSelector('#liaison.coupee');
}

/** Porte quelque chose de ce thème pendant que ses images se perdent. Le Wi-Fi revenu, la photo se complète sans qu'on y touche. */
async function completerSeule(nom, porter) {
  let perdues = true;
  const avant = (page) =>
    page.route('**/themes/vrai-bonhomme/*.webp', (route) => (perdues ? route.abort() : route.continue()));
  const page = await parcours.telephone({ avant });
  await parcours.photographier(page, photo);
  await parcours.voyager(page);
  await page.evaluate(porter, 'vrai-bonhomme');
  await page.waitForTimeout(1000);
  const dessin = () => page.evaluate(() => document.querySelector('#toile').toDataURL());
  const incomplet = await dessin();
  await parcours.capturer(page, `${nom}-sans`);
  perdues = false;
  for (let i = 0; i < 50 && (await dessin()) === incomplet; i++) await page.waitForTimeout(500);
  await parcours.capturer(page, `${nom}-avec`);
  assert.ok((await dessin()) !== incomplet, 'les images sont revenues, mais pas sur la photo');
}

const ESSAIS = {
  'retirée entre deux essais d’envoi, une photo ne revient pas, même si le PC redémarre': async () => {
    const page = await parcours.telephone();
    await parcours.photographier(page, photo);
    // Le PC reçoit la photo, mais sa réponse se perd : le téléphone réessaie pendant sept secondes.
    await page.route('**/api/t/**/photos', async (route) => {
      await route.fetch().catch(() => {});
      await route.abort().catch(() => {});
    });
    await page.click('#envoyer');
    await page.click('#retour');
    await toucherDeuxFois(page, '#liste-en-attente .petit:last-child');
    await attendreReserveVide(page);
    await soiree.arreter();
    await soiree.demarrer();
    await page.waitForTimeout(8000);
    assert.equal(await nombre(), 0);
  },

  'PC muet et page rechargée, la photo part quand même': async () => {
    const page = await parcours.telephone();
    await couper(page);
    await parcours.photographier(page, photo);
    await page.click('#envoyer');
    await page.waitForSelector('#reessayer:not([hidden])', { timeout: 60_000 });
    assert.equal(await page.isHidden('#garder'), false, 'on peut la mettre à l’abri');
    await page.reload();
    await page.waitForSelector('#liste-en-attente li');
    assert.equal(await nombre(), 0);
    await retablir(page);
    await page.waitForSelector('#liste-envoyees li', { timeout: 20_000 });
    assert.equal(await page.isHidden('#en-attente'), true);
    assert.deepEqual([await nombre(), await enReserve(page)], [1, 0]);
  },

  'le PC a reçu la photo mais sa réponse s’est perdue, « Retirer » l’efface quand même': async () => {
    const page = await parcours.telephone();
    // La photo arrive au PC, mais le téléphone ne le saura jamais.
    await page.route('**/api/t/**/photos', async (route) => {
      await route.fetch();
      await route.abort();
    });
    await page.route('**/api/t/**/envois/**', (route) => route.abort());
    await parcours.photographier(page, photo);
    await page.click('#envoyer');
    await page.waitForSelector('#reessayer:not([hidden])', { timeout: 60_000 });
    assert.equal(await nombre(), 1, 'un seul exemplaire malgré quatre essais');
    await toucherDeuxFois(page, '#retirer');
    await attendreResultat(page, 'Elle sera effacée dès que la liaison revient.');
    await page.reload();
    await page.waitForSelector('#retraits:not([hidden])');
    assert.equal(await nombre(), 1);
    await page.unroute('**/api/t/**/envois/**');
    await page.waitForSelector('#retraits', { state: 'hidden', timeout: 20_000 });
    assert.deepEqual([await nombre(), await enReserve(page)], [0, 0]);
  },

  'la liste se redessine entre les deux appuis sur « Retirer » : la photo s’efface quand même': async () => {
    const page = await parcours.telephone();
    await parcours.photographier(page, photo);
    await page.click('#envoyer');
    await attendreResultat(page);
    await page.click('#retour');
    const bouton = page.locator('#liste-envoyees button');
    await bouton.click();
    // Toutes les huit secondes, la réponse du PC redessine les listes.
    await page.evaluate(async () => (await import('/telephone/etat.mjs')).prevenir('pc-revenu'));
    await page.waitForTimeout(900);
    assert.equal(await bouton.textContent(), 'Toucher encore pour effacer');
    await bouton.click();
    await page.waitForSelector('#envoyees', { state: 'hidden' });
    // La page la cache d'abord, puis le demande au PC.
    for (let i = 0; i < 40 && (await nombre()) > 0; i++) await page.waitForTimeout(500);
    assert.equal(await nombre(), 0);
  },

  'l’appli Android se tait : le téléphone qui la porte patiente, les autres cherchent leur Wi-Fi':
    async () => {
      await soiree.arreter();
      await Object.assign(soiree, { cle: 'celle que choisit l’appli' }).demarrer();
      const [appli, autre] = [await parcours.telephone(), await parcours.telephone()];
      await appli.goto(`http://localhost:${soiree.port}${new URL(appli.url()).pathname}`);
      await appli.waitForSelector('#liaison:text-is("Prêt")');
      await soiree.arreter();
      for (const [page, conseil] of [
        [appli, 'Pas de réponse. Patiente un instant.'],
        [autre, 'Pas de réponse. Es-tu sur le bon Wi-Fi ? Au besoin, rescanne le code.'],
      ]) {
        await page.waitForSelector('#liaison.coupee', { timeout: 20_000 });
        assert.equal((await page.textContent('#liaison')).replaceAll('\u00a0', ' '), conseil);
      }
      await soiree.demarrer();
    },

  'invité exclu pendant une coupure, son retrait se fait quand même': async () => {
    await soiree.regler('invites', true);
    await soiree.regler('validation', false);
    const page = await parcours.telephone({ invite: true });
    await parcours.photographier(page, photo);
    await page.click('#envoyer');
    await attendreResultat(page);
    await page.route('**/api/t/**', (route) => route.abort());
    await toucherDeuxFois(page, '#retirer');
    await attendreResultat(page, 'Elle sera effacée dès que la liaison revient.');
    await soiree.regler('invites', false);
    await page.unroute('**/api/t/**');
    await attendreReserveVide(page);
    assert.deepEqual([await nombre(), await enReserve(page)], [0, 0]);
  },

  'après « Tout effacer », une photo en attente disparaît aussi du téléphone': async () => {
    const page = await parcours.telephone();
    await couper(page);
    await parcours.photographier(page, photo);
    await page.click('#envoyer');
    await page.waitForSelector('#reessayer:not([hidden])', { timeout: 60_000 });
    await page.click('#retour');
    assert.equal(await page.isVisible('#en-attente'), true);
    await soiree.application.reglages.changerCodes();
    await page.waitForSelector('#en-attente', { state: 'hidden', timeout: 20_000 });
    assert.match(await page.textContent('#aide-accueil'), /n’ont pas été envoyées/);
    await retablir(page);
    await page.goto((await soiree.application.liaison.adresse()).url);
    await page.waitForTimeout(1500);
    assert.equal(await page.isHidden('#en-attente'), true);
    assert.deepEqual([await nombre(), await enReserve(page)], [0, 0]);
  },

  'Wi-Fi coupé à l’ouverture, la photo part sans décor, puis les thèmes reviennent': async () => {
    const LOURDS = /\/(?:themes|vendor)(?:\/|$)/;
    const avant = (page) => page.route(LOURDS, (route) => route.abort());
    const page = await parcours.telephone({ avant, attendreThemes: false });
    await parcours.photographier(page, photo);
    await page.click('#envoyer');
    await attendreResultat(page);
    assert.equal(await nombre(), 1);
    await page.unroute(LOURDS);
    await page.waitForSelector('#rangee-themes .choix', { state: 'attached', timeout: 20_000 });
    await parcours.photographier(page, photo);
    assert.match(
      await page.textContent('#aide-retouche'),
      /visages? trouvés?/,
      'la détection est revenue aussi',
    );
  },

  'un disque plein est annoncé comme tel, et la raison reste pendant que le téléphone réessaie': async () => {
    const page = await parcours.telephone();
    const { photos } = soiree.application;
    let envois = 0;
    // Le PC lui-même refuse, une fois la photo reçue : interceptée ici, elle ne dirait pas où en est l'envoi.
    photos.ajouter = async () => {
      envois += 1;
      throw new Error('ENOSPC');
    };
    await parcours.photographier(page, photo);
    await page.click('#envoyer');
    await page.waitForSelector('#reessayer:not([hidden])', { timeout: 60_000 });
    const avant = envois;
    assert.deepEqual(await phrases(page, 10_000), [
      "Le PC n'a pas pu enregistrer la photo. Le disque est peut-être plein.",
    ]);
    assert.ok(envois > avant, 'il a bien réessayé tout seul pendant ce temps');
    await page.click('#reessayer');
    assert.match((await phrases(page, 3000)).join(), /Elle arrive…/, '« Réessayer », lui, dit où il en est');
    delete photos.ajouter;
    await attendreResultat(page);
    assert.equal(await nombre(), 1, 'la place revenue, elle est partie toute seule');
  },

  'le PC change d’adresse : le téléphone dit de garder la photo avant de rescanner, car la nouvelle page ne l’a pas':
    async () => {
      const page = await parcours.telephone();
      await rester(page);
      assert.match(await page.textContent('#resultat'), /Reste sur cette page/);
      assert.match(await page.textContent('#liaison'), /Avant de rescanner, touche «.Garder.» à l’accueil/);
      assert.equal(await page.isVisible('#garder'), true);
      await parcours.capturer(page, 'adresse-envoi');
      await page.click('#retour');
      assert.match(await page.textContent('#en-attente h2'), /reste sur cette page/);
      assert.equal(await page.isVisible('#liste-en-attente a'), true, 'le bouton « Garder »');
      await parcours.capturer(page, 'adresse-accueil');
      const { port } = soiree;
      soiree.port = undefined; // un autre port est un autre site pour le navigateur, comme une autre adresse
      await soiree.demarrer();
      const neuve = await page.context().newPage();
      await neuve.goto((await soiree.application.liaison.adresse()).url);
      await neuve.waitForTimeout(1500);
      assert.equal(await neuve.isHidden('#en-attente'), true);
      await soiree.arreter();
      soiree.port = port;
      await soiree.demarrer();
      await page.waitForSelector('#liste-envoyees li', { timeout: 20_000 });
      assert.equal(
        await nombre(),
        1,
        'l’ancienne page, restée ouverte, l’envoie dès que son adresse revient',
      );
    },

  'avant de faire rescanner, le téléphone pense à la photo en retouche, à celle qui attend et au retrait':
    async () => {
      await soiree.regler('invites', true);
      const [principal, invite] = [await parcours.telephone(), await parcours.telephone({ invite: true })];
      await rester(invite);
      assert.match(await invite.textContent('#liaison'), /Au besoin, rescanne sans fermer cette page/);
      assert.equal(await invite.isVisible('#garder'), false, 'il n’a pas ce bouton : ne pas en parler');
      await parcours.capturer(invite, 'adresse-invite');
      await principal.waitForSelector('#liaison.coupee', { timeout: 20_000 });
      assert.match(await principal.textContent('#liaison'), /Au besoin, rescanne le code/);
      await parcours.photographier(principal, photo);
      await principal.waitForSelector('#liaison:has-text("Finis ta photo")', { timeout: 20_000 });
      await parcours.capturer(principal, 'adresse-retouche');
      await soiree.demarrer();
      await principal.waitForSelector('#liaison:not(.coupee)', { timeout: 20_000 });
      await principal.click('#envoyer');
      await attendreResultat(principal);
      await soiree.arreter();
      await toucherDeuxFois(principal, '#retirer');
      await principal.click('#retour');
      await principal.waitForSelector('#liaison:has-text("sans fermer cette page")', { timeout: 20_000 });
      assert.match(
        await principal.textContent('#retraits'),
        /Une photo à effacer .*, ou sur le PC si ça dure/,
      );
      await parcours.capturer(principal, 'retrait-en-attente');
      await soiree.demarrer();
      await attendreReserveVide(principal);
      await attendreReserveVide(invite); // chaque téléphone revoit le PC à son heure, jusqu'à huit secondes après l'autre
      assert.equal(await nombre(), 1, 'celle de l’invité ; l’autre est bien effacée');
    },

  'refusée pour de bon, une photo quitte la file, et le téléphone dit pourquoi': async () => {
    const page = await parcours.telephone();
    await couper(page);
    await parcours.photographier(page, photo);
    await page.click('#envoyer');
    await page.waitForSelector('#reessayer:not([hidden])', { timeout: 60_000 });
    await page.click('#retour');
    const erreur = 'La photo est arrivée incomplète ou illisible.';
    await page.route('**/api/t/**/photos', (route) => route.fulfill({ status: 400, json: { erreur } }));
    await page.waitForSelector('#en-attente', { state: 'hidden', timeout: 20_000 });
    assert.equal(await page.textContent('#aide-accueil'), erreur);
    await parcours.photographier(page, photo);
    await page.goBack();
    assert.doesNotMatch(await page.textContent('#aide-accueil'), /incomplète/, 'un message lu ne reste pas');
  },

  'les images du thème porté se perdent en route : elles reviennent sur la photo': () =>
    completerSeule('theme', async (id) => {
      const { etat } = await import('/telephone/etat.mjs');
      const { changerTheme } = await import('/telephone/themes.mjs');
      await changerTheme(etat.themes.find((theme) => theme.id === id));
    }),

  'les images d’une tenue prise dans un autre thème aussi': () =>
    completerSeule('tenue', async (id) => {
      const { porter } = await import('/telephone/habillage.mjs');
      await porter(`${id}/haut-de-forme`);
    }),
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
