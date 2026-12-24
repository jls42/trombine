// Le 31 décembre, l'écran est resté sur Noël : il demande s'il faut passer au jour de l'an. Dans l'appli Android, la page des
// photos le demande aussi.
//
//   node tests/essai-rappel.mjs <dossier de sortie>

import assert from 'node:assert/strict';

import { Parcours } from './parcours.mjs';

const SECONDE = 1000;
const [sortie] = process.argv.slice(2);
const parcours = await Parcours.ouvrir({ sortie });
const { soiree } = parcours;

const PC = { width: 1280, height: 720 };
const TELEPHONE = { width: 412, height: 915 }; // l'appli Android montre la même page
const CLE = 'une-cle-de-lancement'; // celle que l'appli donne au programme, et à ses propres pages

const ecranLe31 = (heure, taille = PC) =>
  parcours.ecran(taille, (page) => page.clock.install({ time: new Date(2026, 11, 31, ...heure) }));

/** « Non » suffit une fois, à l'accueil comme ensuite devant les photos. */
async function garderNoel() {
  const page = await ecranLe31([20, 0, 0]);
  await page.waitForSelector('#relier #rappel-fete:not([hidden])');
  await parcours.capturer(page, '1-accueil');
  await page.click('#garder-la-fete');
  await page.click('#fermer-qr');
  await page.clock.runFor(30 * SECONDE);
  assert.equal(await page.isVisible('#rappel-fete'), false, 'la question ne revient pas');
  assert.equal(soiree.application.reglages.valeurs.fete, 'noel');
  await page.close();
}

/** « Oui » change les images, et amène le compte à rebours. */
async function passerAuJourDeLAn() {
  const page = await ecranLe31([23, 58, 30]);
  await page.click('#fermer-qr');
  await page.waitForSelector('#messages > #rappel-fete:not([hidden])');
  await parcours.capturer(page, '2-photos');
  await page.keyboard.press('q');
  await page.waitForSelector('#relier #rappel-fete:not([hidden])'); // de retour sous le choix de la fête : il ne cache pas le code
  await page.keyboard.press('q');
  await page.waitForSelector('#messages > #rappel-fete:not([hidden])');
  await page.click('#changer-de-fete');
  await page.waitForSelector('#rappel-fete', { state: 'hidden' });
  assert.equal(soiree.application.reglages.valeurs.fete, 'jour-de-l-an');
  await page.clock.fastForward(40 * SECONDE);
  await page.waitForSelector('#scene-minuit.visible');
  await page.close();
}

/** Un message qui dure, comme « Le réseau a changé », ne cache pas la question : un clic doit pouvoir y répondre. */
async function sousUnMessageQuiDure(taille) {
  const page = await ecranLe31([20, 0, 0], taille);
  await page.route('**/api/ecran/liste', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), reseauChange: true } });
  });
  await page.click('#fermer-qr');
  await page.waitForSelector('#reseau:not([hidden])');
  await parcours.capturer(page, `3-avec-un-message-${taille.width}`);
  await page.click('#garder-la-fete', { timeout: 5 * SECONDE });
  await page.waitForSelector('#rappel-fete', { state: 'hidden' });
  await page.close();
}

/** Ni la télé, ni l'appli Android sur sa télé ne posent de question : personne n'y touche. */
async function jamaisSurLaTele() {
  const page = await parcours.ecran(PC, async (vierge) => {
    await vierge.clock.install({ time: new Date(2026, 11, 31, 20, 0, 0) });
    await vierge.addInitScript(() => {
      globalThis.appliTrombine = { changement() {}, enImages: () => true };
    });
  });
  await page.waitForSelector('#relier:not([hidden])');
  await page.clock.runFor(30 * SECONDE);
  assert.equal(await page.isVisible('#rappel-fete'), false);
  await page.close();
}

const soirDu31 = (page) => page.clock.install({ time: new Date(2026, 11, 31, 20, 0, 0) });

/** Un téléphone du Wi-Fi, invité ou non, n'a pas la clé : la question ne lui est pas posée, et son « Oui » serait refusé. */
async function jamaisAuxAutresTelephones() {
  for (const invite of [false, true]) {
    const page = await parcours.telephone({ invite, avant: soirDu31, attendreThemes: false });
    assert.equal(await page.isVisible('#rappel-fete'), false, invite ? 'un invité' : 'un autre téléphone');
    const statut = await page.evaluate(async () => {
      const [headers, body] = [{ 'X-Trombine': 'ecran' }, '{"cle":"fete","valeur":"jour-de-l-an"}'];
      return (await fetch('/api/ecran/reglages', { method: 'POST', headers, body })).status;
    });
    assert.equal(statut, 403);
    await page.close();
  }
}

/** Le téléphone qui porte l'appli : sa page vient de lui-même, et l'appli lui a donné la clé. */
async function pageDeLAppli() {
  const page = await parcours.telephone({ avant: soirDu31, attendreThemes: false });
  const ici = `http://localhost:${soiree.port}`;
  await page.context().addCookies([{ name: 'cle', value: CLE, url: ici }]);
  await page.goto(ici + new URL(page.url()).pathname);
  await page.waitForSelector('#accueil #rappel-fete:not([hidden])');
  return page;
}

async function garderNoelDansLAppli() {
  const page = await pageDeLAppli();
  await parcours.capturer(page, '4-appli');
  await page.click('#garder-la-fete');
  await page.clock.runFor(30 * SECONDE);
  await page.waitForTimeout(SECONDE); // le programme a répondu plusieurs fois
  assert.equal(await page.isVisible('#rappel-fete'), false, 'la question ne revient pas');
  assert.equal(soiree.application.reglages.valeurs.fete, 'noel');
  await page.close();
}

/** « Oui » sans réponse se dit, et se retente. Ensuite, la photo suivante est déjà du Nouvel An, sans rouvrir la page. */
async function passerAuJourDeLAnDansLAppli() {
  const page = await pageDeLAppli();
  await page.route('**/api/ecran/reglages', (route) => route.abort());
  await page.click('#changer-de-fete');
  await page.waitForSelector('#aide-accueil.importante');
  assert.equal(await page.isVisible('#rappel-fete'), true);
  await parcours.capturer(page, '5-appli-sans-reponse');
  await page.unroute('**/api/ecran/reglages');
  await page.click('#changer-de-fete');
  await page.waitForSelector('#rappel-fete', { state: 'hidden' });
  assert.equal(soiree.application.reglages.valeurs.fete, 'jour-de-l-an');
  await page.waitForSelector('#titre-accueil:text-is("Photo du Nouvel An")');
  assert.equal(await page.isVisible('#aide-accueil.importante'), false, 'le reproche s’efface');
  await parcours.attendre(page, async () => {
    const { themes, theme, fonds } = (await import('/telephone/etat.mjs')).etat;
    return (
      themes.length > 0 && [theme, ...themes, ...fonds].every(({ fetes }) => fetes?.includes('jour-de-l-an'))
    );
  });
  await parcours.capturer(page, '6-appli-nouvel-an');
  await page.close();
}

await soiree.regler('fete', 'noel');
await soiree.regler('minuit', true);
await jamaisSurLaTele();
await garderNoel();
for (const taille of [PC, TELEPHONE]) await sousUnMessageQuiDure(taille);
await passerAuJourDeLAn();
console.log('bon : le 31, l’écran resté sur Noël propose le jour de l’an, une seule fois');

await soiree.regler('fete', 'noel');
await soiree.regler('invites', true);
await jamaisAuxAutresTelephones(); // le programme est sur un PC
await soiree.arreter();
await Object.assign(soiree, { cle: CLE }).demarrer(); // il est dans l'appli
await jamaisAuxAutresTelephones();
await garderNoelDansLAppli();
await passerAuJourDeLAnDansLAppli();
console.log('bon : dans l’appli, la page des photos le propose aussi, et à elle seule');
await parcours.finir();
