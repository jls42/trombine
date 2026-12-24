// Ce qui reste des gens quand le modèle hésite : leurs doigts et leurs cheveux, mais pas les manteaux accrochés au mur.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { trancher } from '../public/moteur/fond/silhouette.mjs';

const COTE = 200;
const HESITANT = 0.55;

/** Quelqu'un que le modèle voit bien, de 20 à 80 ; tout contre lui, puis loin de lui, deux zones où il hésite. */
const masque = Float32Array.from({ length: COTE * COTE }, (_, i) => {
  const x = i % COTE;
  if (x >= 20 && x <= 80) return 1;
  return (x > 80 && x <= 90) || x >= 150 ? HESITANT : 0;
});

const ici = (carte, x, y) => carte[y * COTE + x];
const decoupe = (epaules) => trancher(masque, { largeur: COTE, hauteur: COTE, epaules, portee: 20 });

test('des doigts ou une mèche, tout contre quelqu’un, restent sur la photo avec leurs couleurs', () => {
  const { contour, coeur } = decoupe(0.9);
  assert.ok(ici(contour, 85, 60) > 0.6, `contour ${ici(contour, 85, 60)}`);
  assert.ok(ici(coeur, 85, 60) > 0.3, `cœur ${ici(coeur, 85, 60)}`);
});

test('un manteau accroché plus loin ne vient pas flotter dans le décor', () => {
  const { contour, coeur } = decoupe(0.9);
  assert.ok(ici(contour, 175, 60) < 0.2, `contour ${ici(contour, 175, 60)}`);
  assert.equal(ici(coeur, 175, 60), 0);
});

test('sous les épaules, un fauteuil roulant reste entier, même loin du corps', () => {
  const { contour, coeur } = decoupe(0.3);
  assert.equal(ici(contour, 175, 190), 1);
  assert.equal(ici(coeur, 175, 190), 1);
});
