// Un demi-million de pixels à la fois : une simple boucle va plusieurs fois plus vite que « Float32Array.from ».

/** @param {(i: number) => number} calcul */
export function remplir(taille, calcul) {
  const valeurs = new Float32Array(taille);
  for (let i = 0; i < taille; i++) valeurs[i] = calcul(i);
  return valeurs;
}

/** De 0, sous `bas`, à 1, au-dessus de `haut`, sans à-coup. */
export const adoucir = (bas, haut, valeur) => {
  const t = Math.min(1, Math.max(0, (valeur - bas) / (haut - bas)));
  return t * t * (3 - 2 * t);
};
