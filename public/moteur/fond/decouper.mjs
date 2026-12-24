// Les personnes seules, sur fond transparent.

import { creerToile } from '../../commun/dom.mjs';

import { affiner } from './affiner.mjs';
import { regarder } from './confiance.mjs';
import { chargerDecoupeur } from './decoupeur.mjs';
import { assembler } from './detacher.mjs';
import { eclaircir } from './exposition.mjs';
import { centresDesVisages, remplirLesVisages, toutLeMonde } from './presence.mjs';
import { porteeDe } from './proximite.mjs';
import { garderLesPersonnes, trancher } from './silhouette.mjs';
import { remplir } from './tableaux.mjs';
import { deLoin, deplusPres, enEntier } from './zones.mjs';

const COTE = 900; // du masque

/** Une grandeur par pixel, entre 0 et 1, à partir des couleurs d'une toile. */
function lire(ctx, calcul) {
  const { width, height } = ctx.canvas;
  const { data } = ctx.getImageData(0, 0, width, height);
  return remplir(width * height, (i) => calcul(data, i * 4) / 255);
}

/** @returns {Float32Array | null} le masque des gens, ou null si quelqu'un y manque */
function chercher({ decoupeur, photo, taille, visages }, zones) {
  const masque = lire(regarder(decoupeur, photo, zones, taille), (couleurs, i) => couleurs[i]);
  garderLesPersonnes(masque, taille.largeur, centresDesVisages(visages, taille));
  if (!toutLeMonde(masque, taille, visages)) return null;
  remplirLesVisages(masque, taille, visages);
  return masque;
}

/** Un grand groupe se regarde tout de suite de près ; les autres, seulement si quelqu'un a été oublié. */
function trouverLesGens(scene) {
  const { taille, visages } = scene;
  if (visages.length === 0) return chercher(scene, enEntier(taille));
  const entiere = deLoin(visages, taille) ? null : chercher(scene, enEntier(taille));
  return entiere ?? chercher(scene, deplusPres(visages, taille));
}

function clarteDe(photo, { largeur, hauteur }) {
  const ctx = creerToile(largeur, hauteur).getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(photo, 0, 0, largeur, hauteur);
  return lire(ctx, (couleurs, i) => 0.3 * couleurs[i] + 0.59 * couleurs[i + 1] + 0.11 * couleurs[i + 2]);
}

/**
 * @param {HTMLCanvasElement} origine la photo
 * @param {{trouve?: {x: number, y: number, taille: number, angle: number}}[]} poses les personnes ; ajoutée à la main sur
 *   un ours en peluche, l'une d'elles n'a pas de visage à retrouver
 * @param {(part: number) => void} [suivre] où en est le chargement, la première fois
 * @returns {Promise<HTMLCanvasElement | null>} les gens seuls, à la taille de la photo, ou null si quelqu'un manquerait.
 *   Bloque la page le temps du calcul
 */
export async function decouper(origine, poses, suivre) {
  const decoupeur = await chargerDecoupeur(suivre);
  const photo = eclaircir(origine);
  const echelle = Math.min(1, COTE / Math.max(photo.width, photo.height));
  const [largeur, hauteur] = [photo.width, photo.height].map((cote) => Math.round(cote * echelle));
  const taille = { largeur, hauteur, echelle };
  const visages = poses.flatMap(({ trouve: t }) =>
    t ? [{ x: t.x * echelle, y: t.y * echelle, taille: t.taille * echelle, angle: t.angle }] : [],
  );
  const masque = trouverLesGens({ decoupeur, photo, taille, visages });
  if (!masque) return null;
  const epaules = Math.max(0.3, ...visages.map(({ y, taille: visage }) => (y + visage * 1.6) / hauteur));
  return assembler(
    photo,
    trancher(affiner(masque, clarteDe(photo, taille), taille), {
      ...taille,
      epaules,
      portee: porteeDe(visages),
    }),
    taille,
  );
}
