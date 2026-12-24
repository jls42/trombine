// Ce qui est tout contre quelqu'un : des doigts, une mèche. Le modèle y hésite, et ce sont pourtant bien eux.

import { moyenner } from './moyenne.mjs';
import { adoucir, remplir } from './tableaux.mjs';

const DOIGTS = 0.5; // leur longueur, en largeurs de visage
const [PORTEE_MIN, PORTEE_MAX] = [12, 90]; // en pixels du masque

/** Jusqu'où vont des doigts ou des cheveux, en pixels du masque. @param {{taille: number}[]} visages */
export function porteeDe(visages) {
  const plusGrand = Math.max(0, ...visages.map(({ taille }) => taille));
  return Math.round(Math.min(PORTEE_MAX, Math.max(PORTEE_MIN, DOIGTS * plusGrand)));
}

/** De 0, loin de tout le monde, à 1, tout contre quelqu'un que le modèle a bien vu. */
export function proximite(masque, taille, portee) {
  const surs = remplir(masque.length, (i) => (masque[i] > 0.9 ? 1 : 0));
  const autour = moyenner(surs, taille, portee);
  return remplir(masque.length, (i) => adoucir(0, 0.06, autour[i]));
}
