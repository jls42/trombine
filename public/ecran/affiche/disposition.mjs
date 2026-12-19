// La disposition de l'affiche : des rangées de photos entières, de même hauteur dans une rangée, qui remplissent la
// largeur. Aucune n'est recadrée : personne ne disparaît du bord d'une photo.

/** Au-delà, chaque photo y ferait moins d'un centimètre et demi de côté : l'affiche prend les plus récentes. */
export const PHOTOS_PAR_AFFICHE = 300;

/** Répartit les proportions, dans l'ordre, en `n` rangées de longueurs voisines. Une photo va où tombe son milieu. */
function repartir(rapports, n) {
  const total = rapports.reduce((cumul, rapport) => cumul + rapport, 0);
  const rangees = [[]];
  let cumul = 0;
  for (const rapport of rapports) {
    const fin = (total * rangees.length) / n;
    if (cumul + rapport / 2 > fin && rangees.at(-1).length > 0 && rangees.length < n) rangees.push([]);
    rangees.at(-1).push(rapport);
    cumul += rapport;
  }
  return rangees;
}

/** Chaque rangée prend toute la largeur. @returns la place de chaque photo, dans l'ordre, et la hauteur de l'ensemble */
function empiler(rangees, { largeur, ecart }) {
  const cadres = [];
  let y = 0;
  for (const rangee of rangees) {
    const longueur = rangee.reduce((total, rapport) => total + rapport, 0);
    const hauteur = (largeur - ecart * (rangee.length - 1)) / longueur;
    let x = 0;
    for (const rapport of rangee) {
      cadres.push({ x, y, largeur: hauteur * rapport, hauteur });
      x += hauteur * rapport + ecart;
    }
    y += hauteur + ecart;
  }
  return { cadres, hauteur: y - ecart };
}

/** Le nombre de rangées qui laisse aux photos le plus de place, une fois l'ensemble ramené dans la zone. */
function meilleure(rapports, zone) {
  let choisie = null;
  for (let n = 1; n <= rapports.length; n++) {
    const essai = empiler(repartir(rapports, n), zone);
    if (essai.cadres.some(({ hauteur }) => hauteur <= 0)) continue; // trop de photos par rangée pour leurs écarts
    const echelle = Math.min(1, zone.hauteur / essai.hauteur);
    const place = echelle ** 2 * essai.cadres.reduce((total, c) => total + c.largeur * c.hauteur, 0);
    if (!choisie || place > choisie.place) choisie = { ...essai, echelle, place };
  }
  return choisie;
}

/**
 * @param {number[]} rapports largeur / hauteur de chaque photo, dans l'ordre de l'affiche
 * @param {{x: number, y: number, largeur: number, hauteur: number, ecart: number}} zone en pixels de l'affiche
 * @returns {{x: number, y: number, largeur: number, hauteur: number}[]} la place de chaque photo, centrée dans la zone
 */
export function disposer(rapports, zone) {
  if (rapports.length === 0) return [];
  const { cadres, hauteur, echelle } = meilleure(rapports, zone);
  const gauche = zone.x + (zone.largeur * (1 - echelle)) / 2;
  const haut = zone.y + (zone.hauteur - hauteur * echelle) / 2;
  return cadres.map(({ x, y, largeur, hauteur: h }) => ({
    x: gauche + x * echelle,
    y: haut + y * echelle,
    largeur: largeur * echelle,
    hauteur: h * echelle,
  }));
}

/**
 * L'affiche entière : les titres, puis les photos, centrés ensemble sur la feuille. L'écart entre les photos et leur
 * liseré suivent leur taille : fixes, ils mangeraient la place quand elles sont nombreuses.
 * @param {{largeur: number, hauteur: number, marge: number, titres: number}} feuille `titres` est la hauteur qu'ils
 *   prennent, l'espace qui les suit compris
 * @returns {{titres: number, bord: number, places: {x: number, y: number, largeur: number, hauteur: number}[]}} où
 *   commencent les titres, l'épaisseur du liseré, et la place de chaque photo
 */
export function composer(rapports, { largeur, hauteur, marge, titres }) {
  const espace = { x: marge, y: 0, largeur: largeur - 2 * marge, hauteur: hauteur - 2 * marge - titres };
  const cote = Math.sqrt((espace.largeur * espace.hauteur) / Math.max(1, rapports.length)); // celui d'une photo, à peu près
  const bord = Math.min(12, Math.max(4, cote * 0.012));
  const places = disposer(rapports, { ...espace, ecart: Math.min(84, Math.max(4 * bord, cote * 0.06)) });
  const haut = places.reduce((plusHaut, { y }) => Math.min(plusHaut, y), Infinity);
  const bas = places.reduce((plusBas, { y, hauteur: h }) => Math.max(plusBas, y + h), -Infinity);
  const debut = (hauteur - titres - (places.length > 0 ? bas - haut : 0)) / 2;
  const posees = places.map((place) => ({ ...place, y: place.y - haut + debut + titres }));
  return { titres: debut, bord, places: posees };
}
