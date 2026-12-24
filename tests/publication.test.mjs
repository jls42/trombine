// L'adresse du tunnel ne s'annonce qu'une fois publiée par Cloudflare : avant, le QR code mènerait dans le vide.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { attendreLaPublication } from '../lib/gardien/publication.mjs';
import { pourquoi } from '../lib/voies/raisons.mjs';
import { jusqua } from './aides.mjs';

const adresse = 'a-b.trycloudflare.com';
const OUVERTE = { etat: 'ouverte', adresse };
const ATTENTE = { etat: 'attente', raison: 'Publication' };
const souffler = (ms = 40) => new Promise((ok) => setTimeout(ok, ms));

/** @param {boolean[]} reponses ce que Cloudflare répond, question après question ; la dernière se répète */
function guet(reponses, enMarche = () => true) {
  const dites = [];
  const questions = [];
  const verifier = async (nom) => {
    questions.push(nom);
    return reponses.length > 1 ? reponses.shift() : reponses[0];
  };
  const suivre = attendreLaPublication((nouvelle) => dites.push(nouvelle), enMarche, {
    verifier,
    intervalle: 2,
  });
  return { suivre, dites, questions };
}

test('déjà publiée, l’adresse est annoncée sans un mot de plus', async () => {
  const { suivre, dites } = guet([true]);
  suivre(OUVERTE);
  await jusqua(() => dites.length);
  await souffler();
  assert.deepEqual(dites, [OUVERTE]);
});

test('pas encore publiée : on le dit une seule fois, puis elle s’annonce toute seule', async () => {
  const { suivre, dites } = guet([false, false, false, true]);
  suivre(OUVERTE);
  await jusqua(() => dites.length === 2);
  assert.deepEqual(dites, [ATTENTE, OUVERTE]);
  assert.match(pourquoi('internet', 'Publication', { encore: true }), /code s’affichera tout seul/);
});

test('une coupure pendant l’attente passe devant, et le retour à la même adresse ne fait plus attendre', async () => {
  const COUPEE = { etat: 'coupee', adresse };
  const { suivre, dites, questions } = guet([false, true]);
  suivre(OUVERTE);
  await jusqua(() => dites.length === 2);
  suivre(COUPEE);
  suivre(OUVERTE);
  await jusqua(() => dites.length === 4);
  assert.deepEqual(dites, [ATTENTE, OUVERTE, COUPEE, OUVERTE]);
  assert.equal(questions.length, 2);
});

test('une autre voie choisie entre-temps : plus un mot, et plus de question', async () => {
  let enMarche = true;
  const { suivre, dites, questions } = guet([false], () => enMarche);
  suivre(OUVERTE);
  await souffler(10);
  enMarche = false;
  await souffler(10);
  const posees = questions.length;
  await souffler();
  assert.equal(questions.length, posees);
  assert.deepEqual(dites, [ATTENTE]);
});
