// Un Wi-Fi très lent, aux débits relevés dans une vraie maison : la photo d'un invité finit par arriver, sans repartir de zéro,
// et la page dit où elle en est.
//
//   node tests/essai-wifi-lent.mjs <photo.jpg> <dossier de sortie>

import assert from 'node:assert/strict';

import { Parcours } from './parcours.mjs';

const [photo, sortie] = process.argv.slice(2);
const LENT = { offline: false, latency: 90, downloadThroughput: 740_000, uploadThroughput: 22_000 };

const parcours = await Parcours.ouvrir({ sortie });
const { soiree } = parcours;

async function ralentir(page) {
  const chrome = await page.context().newCDPSession(page);
  await chrome.send('Network.enable');
  await chrome.send('Network.emulateNetworkConditions', LENT);
}

/** Tout ce que la page a écrit à cet endroit, sans doublon. */
const noter = (page, id) =>
  page.evaluate((cible) => {
    const vus = (globalThis.vus ??= {});
    const liste = (vus[cible] = []);
    const lire = () => {
      const texte = document.getElementById(cible).textContent;
      if (texte !== liste.at(-1)) liste.push(texte);
    };
    new MutationObserver(lire).observe(document.getElementById(cible), {
      childList: true,
      characterData: true,
      subtree: true,
    });
  }, id);

try {
  await soiree.regler('invites', true);
  await soiree.regler('validation', false);
  await soiree.application.comprimer(); // comme au démarrage du programme
  let envois = 0;
  const page = await parcours.telephone({ invite: true, avant: ralentir, attendreThemes: false });
  page.on(
    'request',
    (demande) => (envois += demande.method() === 'POST' && demande.url().endsWith('/photos')),
  );
  for (const id of ['resultat', 'attente']) await noter(page, id);
  await parcours.photographier(page, photo);
  await parcours.voyager(page);
  const debut = Date.now();
  await page.click('#envoyer');
  await page.waitForSelector('#retirer:not([hidden])', { timeout: 90_000 });
  const { resultat, attente } = await page.evaluate(() => globalThis.vus);
  const passages = await page.evaluate(() => {
    const fichiers = performance.getEntriesByType('resource');
    return fichiers.filter((r) => r.name.endsWith('/personnes.tflite') && r.transferSize > 1e6).length;
  });
  console.log(`envoyée en ${Math.round((Date.now() - debut) / 1000)} s, en ${envois} envoi(s)`);
  console.log(resultat.slice(0, 4).join(' | '), '…', resultat.at(-1), '\n', attente.slice(0, 5).join(' | '));
  assert.equal(resultat.at(-1), "C'est envoyé ! Elle passera à l'écran.");
  assert.ok(passages <= 1, `le gros modèle passe une fois sur le Wi-Fi, pas ${passages}`);
  assert.equal(envois, 1, 'elle n’est pas repartie de zéro');
  assert.ok(
    resultat.some((texte) => /^Envoi… \d+ %$/.test(texte)),
    'la page dit où en est l’envoi',
  );
  assert.ok(
    attente.some((texte) => /arrive… \d+ %$/.test(texte)),
    'et où en est le décor',
  );
  assert.equal((await soiree.liste()).photos.length, 1);
  console.log('bon : sur un Wi-Fi très lent, la photo arrive en une fois, et la page dit où elle en est');
} finally {
  await parcours.finir();
}
