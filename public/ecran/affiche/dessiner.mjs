// L'affiche de la soirée : toutes les photos de l'écran sur une grande image, à imprimer en A3 ou en A4. Elle se fait sur
// ce PC, avec les photos qu'il montre déjà, une à la fois : même deux cents photos tiennent en mémoire. Un fond de papier
// crème : une imprimante de maison s'en sort mieux qu'avec la nuit de l'écran.

import { composer } from './disposition.mjs';

const FEUILLE = { largeur: 4961, hauteur: 3508, marge: 230, titres: 620, ecart: 84 }; // A3 couché, 300 points par pouce
const BORD = 12; // le liseré blanc des photos, comme à l'écran
const FILET = 90; // le filet rouge du cadre, depuis le bord
const COULEURS = { papier: '#fbf4e6', nuit: '#0b1f2a', baie: '#c01f2e' };
const POLICE = "'Carter One', 'Trebuchet MS', sans-serif";

/** Une photo de l'écran, décodée à la taille demandée. Retirée entre-temps, elle manque : l'affiche est à refaire. */
async function ouvrir(id, taille = { resizeWidth: 256 }) {
  const reponse = await fetch(`/photos/${id}`, { cache: 'no-store' });
  if (!reponse.ok) throw new Error('Une photo a été retirée entre-temps.');
  return createImageBitmap(await reponse.blob(), { resizeQuality: 'high', ...taille });
}

/** Les proportions de chaque photo, lues en tout petit : rien n'est gardé en mémoire. */
async function mesurer(ids) {
  const rapports = [];
  for (const id of ids) {
    const vignette = await ouvrir(id);
    rapports.push(vignette.width / vignette.height);
    vignette.close();
  }
  return rapports;
}

/** Le papier, son filet, puis le titre et la date, à partir de `haut`. */
function peindre(ctx, { titre, sousTitre }, haut) {
  const { largeur, hauteur, marge } = FEUILLE;
  ctx.fillStyle = COULEURS.papier;
  ctx.fillRect(0, 0, largeur, hauteur);
  Object.assign(ctx, { strokeStyle: COULEURS.baie, lineWidth: 6, textAlign: 'center' });
  ctx.strokeRect(FILET, FILET, largeur - 2 * FILET, hauteur - 2 * FILET);
  Object.assign(ctx, { fillStyle: COULEURS.nuit, font: `270px ${POLICE}` });
  ctx.fillText(titre, largeur / 2, haut + 250, largeur - 2 * marge);
  Object.assign(ctx, { fillStyle: COULEURS.baie, font: `104px ${POLICE}` });
  ctx.fillText(sousTitre, largeur / 2, haut + 410, largeur - 2 * marge);
}

/** Une photo à sa place, dans son liseré blanc, avec une ombre douce. */
async function poser(ctx, id, { x, y, largeur, hauteur }) {
  const photo = await ouvrir(id, { resizeWidth: Math.round(largeur), resizeHeight: Math.round(hauteur) });
  ctx.save();
  Object.assign(ctx, {
    shadowColor: 'rgb(11 31 42 / 0.28)',
    shadowBlur: 36,
    shadowOffsetY: 14,
    fillStyle: '#fff',
  });
  ctx.fillRect(x - BORD, y - BORD, largeur + 2 * BORD, hauteur + 2 * BORD);
  ctx.restore();
  ctx.drawImage(photo, x, y, largeur, hauteur);
  photo.close();
}

/**
 * @param {string[]} ids les photos de l'écran, dans l'ordre où elles sont arrivées
 * @param {{titre: string, sousTitre: string}} textes
 * @param {(faites: number) => void} avancer pour dire où on en est
 * @returns {Promise<Blob>} un JPEG
 */
export async function dessinerAffiche(ids, textes, avancer = () => {}) {
  await document.fonts.load(`270px ${POLICE}`);
  const toile = new OffscreenCanvas(FEUILLE.largeur, FEUILLE.hauteur);
  const ctx = toile.getContext('2d');
  const { titres, places } = composer(await mesurer(ids), FEUILLE);
  peindre(ctx, textes, titres);
  for (const [rang, id] of ids.entries()) {
    await poser(ctx, id, places[rang]);
    avancer(rang + 1);
  }
  return toile.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
}
