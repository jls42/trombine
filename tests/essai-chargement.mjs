// Un fichier se perd pendant que la page se charge : elle doit s'en sortir seule, ou dire quoi faire.
//
//   node tests/essai-chargement.mjs <dossier de sortie>

import assert from 'node:assert/strict';

import { devices } from 'playwright-core';

import { Parcours, jouer } from './parcours.mjs';

const parcours = await Parcours.ouvrir({ sortie: process.argv[2] });
const { soiree } = parcours;

async function ouvrir(chemin, preparer, appareil = devices['Pixel 7']) {
  const page = await (await parcours.navigateur.newContext({ ...appareil })).newPage();
  await preparer(page);
  // Sans attendre la fin du chargement : c'est justement lui qu'on observe.
  await page.goto(`http://localhost:${soiree.port}${chemin}`, { waitUntil: 'commit' });
  return page;
}

const telephone = () => `/t/${soiree.application.reglages.code}/`;
// Ouverte par « localhost », comme dans l'appli Android, elle dit « Prêt » : il n'y a pas de PC à rejoindre.
const reliee = (page) =>
  page.waitForFunction(() => document.querySelector('#liaison').textContent === 'Prêt', null, {
    timeout: 20_000,
  });

/** Perd ce fichier les premières fois. @returns combien de fois il a été demandé */
async function perdre(page, fichier, fois) {
  let demandes = 0;
  await page.route(fichier, (route) => {
    demandes += 1;
    return demandes <= fois ? route.abort('internetdisconnected') : route.continue();
  });
  return () => demandes;
}

const ESSAIS = {
  async 'un fichier perdu : la page du téléphone se recharge et marche'() {
    for (const fichier of ['**/telephone/gestes.mjs', '**/moteur/decors/neige.mjs', '**/telephone.css']) {
      const page = await ouvrir(telephone(), (neuve) => perdre(neuve, fichier, 2));
      await reliee(page);
      assert.equal(await page.isEnabled('#appareil'), true, fichier);
      assert.equal(await page.evaluate(() => sessionStorage.length), 0, 'le compte repart de zéro');
      await page.close();
    }
  },

  async 'tant qu’elle n’est pas prête, « Prendre la photo » n’ouvre pas l’appareil'() {
    const page = await ouvrir(telephone(), (neuve) =>
      neuve.route('**/telephone/gestes.mjs', (route) => setTimeout(() => route.continue(), 2500)),
    );
    await page.waitForSelector('#appareil', { state: 'attached' });
    assert.equal(await page.isEnabled('#appareil'), false);
    await reliee(page);
    assert.equal(await page.isEnabled('#appareil'), true);
    await page.close();
  },

  async 'PC muet pendant le chargement : elle attend qu’il revienne'() {
    let coupe = false;
    const page = await ouvrir(telephone(), async (neuve) => {
      await neuve.route('**/telephone/gestes.mjs', (route) => {
        if (coupe) return route.continue();
        coupe = true;
        setTimeout(() => (coupe = 'revenu'), 4000);
        return route.abort('internetdisconnected');
      });
      await neuve.route('**/sante', (route) => (coupe === 'revenu' ? route.continue() : route.abort()));
    });
    await page.waitForSelector('text=La page se recharge');
    await reliee(page);
    await page.close();
  },

  async 'perdu pour de bon : elle cesse d’insister et le dit'() {
    let combien;
    const page = await ouvrir(telephone(), async (neuve) => {
      combien = await perdre(neuve, '**/telephone/gestes.mjs', Infinity);
    });
    await page.waitForSelector('text=Vérifie le Wi-Fi, puis recharge-la', { timeout: 60_000 });
    const demandes = combien();
    await page.waitForTimeout(3000);
    assert.equal(combien(), demandes, 'plus aucun rechargement');
    await page.close();
  },

  async 'le grand écran s’en sort aussi'() {
    const perdu = (neuve) => perdre(neuve, '**/ecran/regie.mjs', 1);
    const page = await ouvrir('/ecran', perdu, devices['Desktop Edge']);
    await page.waitForSelector('#carte-page:not([hidden])', { timeout: 20_000 });
    await page.close();
  },
};

try {
  await jouer(ESSAIS, process.argv[3], (essai) => essai());
} finally {
  await parcours.finir();
}
