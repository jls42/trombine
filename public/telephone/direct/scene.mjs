// Ce qu'on voit en direct : l'image de la caméra, le décor et les tenues.

import { $, creerToile } from '../../commun/dom.mjs';
import { dessinerDecor } from '../../moteur/decors/decor.mjs';
import { signer } from '../../moteur/decors/signature.mjs';
import { dessinerTenues } from '../../moteur/tenues/habiller.mjs';

import { etat } from '../etat.mjs';

const COTE_APERCU = 1280;
const COTE_DETECTION = 512; // le modèle travaille en plus petit encore : inutile d'en donner plus

const reduction = (largeur, hauteur, cote) => Math.min(1, cote / Math.max(largeur, hauteur));

/** Le décor ne bouge pas : on le dessine une fois, puis on le recopie à chaque image. */
function dessinerUneFois(plan, { width, height }) {
  const toile = creerToile(width, height);
  dessinerDecor(toile.getContext('2d'), plan, { ...etat, poses: [] });
  return toile;
}

/** Prépare les toiles : au départ, quand on tourne le téléphone, et quand le thème change. */
export function preparerScene({ videoWidth, videoHeight }) {
  const toile = $('toile-direct');
  const echelle = reduction(videoWidth, videoHeight, COTE_APERCU);
  toile.width = Math.round(videoWidth * echelle);
  toile.height = Math.round(videoHeight * echelle);
  const plus = reduction(toile.width, toile.height, COTE_DETECTION);
  const petite = creerToile(toile.width * plus, toile.height * plus);
  petite.getContext('2d', { willReadFrequently: true });
  return {
    toile,
    petite,
    couchee: videoWidth > videoHeight,
    images: etat.images,
    combien: etat.images.size,
    derriere: dessinerUneFois('derriere', toile),
    devant: dessinerUneFois('devant', toile),
  };
}

/** Les têtes passent devant le décor du haut : il n'est dessiné qu'autour d'elles. */
function autourDesTetes({ width, height }, poses) {
  const autour = new Path2D();
  autour.rect(0, 0, width, height);
  for (const { x, y, taille } of poses) {
    autour.moveTo(x + taille * 0.56, y - taille * 0.15);
    autour.ellipse(x, y - taille * 0.15, taille * 0.56, taille * 0.72, 0, 0, Math.PI * 2);
  }
  return autour;
}

export function dessinerScene({ toile, derriere, devant }, poses) {
  const ctx = toile.getContext('2d');
  if (etat.decor) {
    ctx.save();
    ctx.clip(autourDesTetes(toile, poses), 'evenodd');
    ctx.drawImage(derriere, 0, 0);
    ctx.restore();
  }
  dessinerTenues(ctx, poses, etat);
  if (etat.decor) ctx.drawImage(devant, 0, 0);
  signer(ctx, { poses: [], marque: etat.marque });
}
