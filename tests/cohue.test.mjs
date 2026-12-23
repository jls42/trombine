// La cohue : des centaines d'opérations en même temps, dans un ordre quelconque. À la fin, les dossiers
// doivent contenir exactement les photos que personne n'a retirées, chacune une seule fois.

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';

import { trouverEnvoi } from '../lib/photos/album.mjs';
import { hasard } from '../public/commun/hasard.mjs';
import { ECRAN, Soiree, nouvelleCle } from './aides.mjs';

const PHOTOS = 250;

const RAPPELS = 100; // assez pour laisser passer l'affluence ; sans limite, un échec ferait tourner l'essai sans fin
const PAS_JOINT = new Set(['ECONNREFUSED', 'ETIMEDOUT']);

/** L'appel n'a même pas atteint le programme. « localhost » a deux adresses : chacune peut échouer à sa façon. */
const pasJoint = ({ cause }) =>
  [cause, ...(cause?.errors ?? [])].some((erreur) => PAS_JOINT.has(erreur?.code));

/**
 * Trop d'appels à la fois : Windows en refuse avant même que le programme les voie. Un téléphone rappelle, l'essai aussi.
 * Toute autre erreur est un vrai échec.
 */
async function insister(appeler, reste = RAPPELS) {
  try {
    return await appeler();
  } catch (error) {
    if (reste === 0 || !pasJoint(error)) throw error;
    await new Promise((ok) => setTimeout(ok, 30));
    return insister(appeler, reste - 1);
  }
}

/** Une photo vit sa vie : envoyée une ou deux fois, parfois acceptée, parfois retirée, n'importe quand. */
async function vivre(soiree, tirage) {
  const { code, codeInvite } = soiree.application.reglages;
  const cle = nouvelleCle();
  const suite = { cle, acceptee: tirage() < 0.6, retiree: tirage() < 0.4, parLePC: false };
  const attendre = () => new Promise((ok) => setTimeout(ok, tirage() * 40));
  // Comme la page du téléphone : « plus tard » n'est pas un refus, elle renvoie la même photo.
  const envoyer = async () => {
    await attendre();
    const reponse = await insister(() => soiree.envoyer({ cle, code: codeInvite }));
    return reponse.status === 503 ? envoyer() : reponse;
  };
  const envois = Promise.all([envoyer(), ...(tirage() < 0.3 ? [envoyer()] : [])]);
  const retrait = suite.retiree && attendre().then(() => insister(() => soiree.retirer(cle, codeInvite)));
  const [reponse] = await envois;
  const { id } = await reponse.json();
  if (id && suite.acceptee)
    await insister(() => soiree.ailleurs(`/api/t/${code}/attente/${id}`, { method: 'POST' }));
  if (id && tirage() < 0.1) {
    suite.parLePC = true;
    await insister(() => soiree.pc(`/api/ecran/photos/${id}`, { method: 'DELETE', headers: ECRAN }));
  }
  await retrait;
  return suite;
}

test('dans la cohue, aucune photo perdue, en double, ni revenue après un retrait', async (essai) => {
  const soiree = new Soiree();
  await soiree.demarrer();
  essai.after(() => soiree.finir());
  await soiree.regler('invites', true);
  await soiree.regler('validation', true);
  const tirage = hasard(20261214);
  const lister = setInterval(() => soiree.liste().catch(() => {}), 15);
  essai.after(() => clearInterval(lister)); // même en échec : sinon, il tournerait sans fin
  const vies = await Promise.all(Array.from({ length: PHOTOS }, () => vivre(soiree, tirage)));
  clearInterval(lister);
  const { photos } = await insister(() => soiree.liste());

  const restantes = vies.filter(({ retiree, parLePC }) => !retiree && !parLePC);
  const compter = async (dossier) => (await fs.readdir(path.join(soiree.dossier, dossier))).length;
  const acceptees = restantes.filter(({ acceptee }) => acceptee).length;
  assert.equal(await compter('photos'), acceptees, 'à l’écran');
  assert.equal(await compter('attente'), restantes.length - acceptees, 'en attente');
  assert.equal(photos.length, acceptees, 'toutes montrables');
  const album = soiree.application.album;
  for (const { cle, retiree, parLePC } of vies) {
    assert.equal(trouverEnvoi(album, cle) === null, retiree || parLePC, cle);
  }
  assert.ok(acceptees > 50, 'l’essai a vraiment brassé des photos');
});
