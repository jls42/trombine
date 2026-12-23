// La fête choisie sur le PC : ses lieux, ses accessoires, ses titres et son petit mot, et rien de celle d'avant.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';

import { SCHEMA } from '../lib/reglages/schema.mjs';
import { proposer } from '../lib/themes/offre.mjs';
import { feteDuJour } from '../public/commun/calendrier.mjs';
import { estDe, FETES, feteDe, plaque, PREMIERE } from '../public/commun/fetes.mjs';
import { Soiree } from './aides.mjs';

const TEXTES = ['nom', 'souhait', 'une', 'plusieurs', 'plaque', 'rappel'];
const MOT_MAX = 28; // celui du réglage « Le petit mot »

let soiree;
beforeEach(async () => {
  soiree = new Soiree();
  await soiree.demarrer();
});
afterEach(() => soiree.finir());

const telephone = async (suite) =>
  (await soiree.ailleurs(`/api/t/${soiree.application.reglages.code}${suite}`)).json();

test('l’horloge dit quelle fête est du jour, et rien les autres jours', () => {
  for (const [mois, jour, attendue] of [
    [11, 23, undefined],
    [11, 24, 'noel'],
    [11, 25, 'noel'],
    [11, 30, undefined],
    [11, 31, 'jour-de-l-an'],
    [0, 1, undefined],
    [6, 14, undefined],
  ])
    assert.equal(feteDuJour(new Date(2026, mois, jour, 21)), attendue, `${jour}/${mois + 1}`);
});

test('chaque fête a tous ses textes, et un souhait qui tient sur les photos', () => {
  for (const [id, fete] of Object.entries(FETES)) {
    for (const cle of TEXTES) assert.ok(fete[cle]?.trim(), `${id} : « ${cle} » manque`);
    assert.ok(fete.souhait.length <= MOT_MAX, id);
  }
  assert.equal(feteDe('inconnue'), FETES[PREMIERE]);
  assert.equal(feteDe('constructor'), FETES[PREMIERE]);
});

test('la plaque de la boule à neige porte la bonne année', () => {
  assert.equal(plaque('noel', new Date(2026, 11, 24)), 'Noël 2026');
  assert.equal(plaque('jour-de-l-an', new Date(2026, 11, 31)), 'Bonne année 2027');
  assert.equal(plaque('jour-de-l-an', new Date(2027, 0, 1)), 'Bonne année 2027');
});

test('chaque fête propose de quoi faire une photo, dans toutes les familles d’images, et rien des autres', async () => {
  const { catalogue } = soiree.application;
  for (const fete of Object.keys(FETES)) {
    assert.equal((await soiree.regler('fete', fete)).status, 200);
    for (const style of ['vrai', 'dessin', 'tout']) {
      await soiree.regler('style', style);
      const offre = await telephone('/themes');
      assert.ok(offre.fonds.length >= 8, `${fete}, ${style} : ${offre.fonds.length} lieux`);
      assert.ok(
        offre.themes.some(({ tenues }) => Object.keys(tenues).length > 0),
        `${fete}, ${style}`,
      );
      const ailleurs = [...catalogue.themes, ...catalogue.fonds].filter((element) => !estDe(fete)(element));
      const interdits = new Set(ailleurs.map(({ id }) => id));
      assert.deepEqual(
        [...offre.themes, ...offre.fonds].map(({ id }) => id).filter((id) => interdits.has(id)),
        [],
      );
    }
  }
});

test('changer de fête prévient les téléphones, et change le petit mot si personne ne l’a choisi', async () => {
  const avant = await telephone('/etat');
  assert.equal(avant.fete, 'noel');
  await soiree.regler('fete', 'jour-de-l-an');
  const apres = await telephone('/etat');
  assert.equal(apres.fete, 'jour-de-l-an');
  assert.notEqual(apres.offre, avant.offre);
  assert.equal(apres.marque.message, 'Bonne année');

  await soiree.regler('message', 'Vive nous !');
  await soiree.regler('fete', 'noel');
  assert.equal((await telephone('/etat')).marque.message, 'Vive nous !');
});

test('un réglage propre à une fête en nomme une vraie', () => {
  const propres = Object.entries(SCHEMA).filter(([, { fete }]) => fete);
  assert.deepEqual(
    propres.map(([cle]) => cle),
    ['sansPereNoel', 'sansAlcool', 'minuit'],
  );
  for (const [cle, { fete }] of propres) assert.ok(Object.hasOwn(FETES, fete), cle);
});

test('« Sans père Noël » ne se propose qu’à Noël : ailleurs, il n’est nulle part', () => {
  const { themes, fonds } = soiree.application.catalogue;
  const egares = [...themes, ...fonds].filter(
    ({ fetes = [PREMIERE], pereNoel }) => pereNoel && fetes.some((fete) => fete !== SCHEMA.sansPereNoel.fete),
  );
  assert.deepEqual(
    egares.map(({ id }) => id),
    [],
  );
});

test('une fête inconnue est refusée, et un ancien réglage sans fête reste à Noël', async () => {
  assert.equal((await soiree.regler('fete', 'carnaval-de-mars')).status, 400);
  assert.equal(soiree.application.reglages.valeurs.fete, 'noel');
});

test('« Sans alcool » : plus un verre, ni à poser ni dans les lieux, et le reste ne bouge pas', () => {
  const images = { verre: { fichier: 'verre.webp', alcool: true }, ballons: { fichier: 'ballons.webp' } };
  const decor = { devant: [{ element: 'personnage', images: ['verre', 'ballons'] }] };
  const catalogue = {
    themes: [{ id: 'minuit', images, tenues: {}, decor }],
    fonds: [{ id: 'bar', alcool: true }, { id: 'place' }],
  };
  const reglages = { fete: 'noel', style: 'tout', ecartes: [] };
  const montre = ({ themes, fonds }) => [themes[0].decor.devant[0].images, fonds.map(({ id }) => id)];
  assert.deepEqual(montre(proposer(catalogue, reglages)), [
    ['verre', 'ballons'],
    ['bar', 'place'],
  ]);
  assert.deepEqual(montre(proposer(catalogue, { ...reglages, sansAlcool: true })), [['ballons'], ['place']]);
});

test('une image qui porte une année ne se propose que pour celle-là', () => {
  const images = { ballons: { fichier: 'ballons-2027.webp', annee: 2027 }, gui: { fichier: 'gui.webp' } };
  const decor = { devant: [{ element: 'personnage', images: ['ballons', 'gui'] }] };
  const catalogue = { themes: [{ id: 'minuit', images, tenues: {}, decor }], fonds: [] };
  const le = (annee, mois, jour) =>
    proposer(catalogue, { fete: 'noel', style: 'tout', ecartes: [] }, new Date(annee, mois, jour)).themes[0]
      .decor.devant[0].images;
  assert.deepEqual(le(2026, 11, 31), ['ballons', 'gui']);
  assert.deepEqual(le(2027, 0, 1), ['ballons', 'gui']);
  assert.deepEqual(le(2027, 11, 31), ['gui']);
});
