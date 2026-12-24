// Recale un masque grossier sur les vrais contours de la photo : c'est le « filtre guidé » de He, Sun et Tang (2010).
// Là où la photo change de clarté, le masque change aussi ; là où elle est unie, il est lissé.

import { moyenner } from './moyenne.mjs';
import { remplir } from './tableaux.mjs';

const RAYON = 6; // en pixels du masque
const TOLERANCE = 0.0006; // plus petite, elle suit des contours plus ténus

/**
 * @param {Float32Array} masque de 0 à 1
 * @param {Float32Array} clarte celle de la photo, de 0 à 1, à la même taille
 * @returns {Float32Array} le masque, posé sur les contours
 */
export function affiner(masque, clarte, taille) {
  const nombre = masque.length;
  const lisse = (valeurs) => moyenner(valeurs, taille, RAYON);
  const moyenne = (calcul) => lisse(remplir(nombre, calcul));
  const deClarte = lisse(clarte);
  const deMasque = lisse(masque);
  const deCarre = moyenne((i) => clarte[i] * clarte[i]);
  const deProduit = moyenne((i) => masque[i] * clarte[i]);
  const pente = remplir(
    nombre,
    (i) => (deProduit[i] - deClarte[i] * deMasque[i]) / (deCarre[i] - deClarte[i] * deClarte[i] + TOLERANCE),
  );
  const pentes = lisse(pente);
  const bases = moyenne((i) => deMasque[i] - pente[i] * deClarte[i]);
  return remplir(nombre, (i) => Math.min(1, Math.max(0, pentes[i] * clarte[i] + bases[i])));
}
