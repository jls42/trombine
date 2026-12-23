// Les décorations de la photo : la mascotte, qui vient toute seule, et celles qu'on ajoute.

import { auHasard, hasard } from '../commun/hasard.mjs';
import { poserObjet } from '../moteur/objets.mjs';
import { imagesDuTheme } from '../moteur/themes.mjs';

import { changer, etat } from './etat.mjs';
import { signaler } from './pc.mjs';
import { personnagesDe, tousLesPersonnages } from './personnages.mjs';
import { montrerAnneau } from './toile.mjs';

const MAXIMUM = 12; // au-delà, on ne voit plus les gens

/** La mascotte du thème prend place dans le coin où elle gêne le moins, et remplace la précédente. Un thème peut s'en passer. */
export function inviterLaMascotte() {
  const { source, theme, images, graine } = etat;
  const gardes = etat.objets.filter(({ mascotte }) => !mascotte);
  const candidats = personnagesDe(theme).filter(({ cle }) => images.has(cle));
  if (!source) return;
  if (candidats.length === 0) return changer({ objets: gardes, objetChoisi: null }, 'scene', 'choix');
  const { cle, fichier } = candidats[Math.floor(hasard(graine)() * candidats.length)];
  const objet = { ...poserObjet(images.get(cle), source, { ...etat, objets: [] }), fichier, mascotte: true };
  changer({ objets: [objet, ...gardes], objetChoisi: null }, 'scene', 'choix');
}

/** Une décoration de plus, choisie dans la rangée. Elle est aussitôt prête à être déplacée. */
export async function ajouterDecoration({ cle, fichier, theme }) {
  const { source } = etat;
  const images = await imagesDuTheme(theme, signaler);
  if (!source || source !== etat.source || !images.has(cle) || etat.objets.length >= MAXIMUM) return;
  const objet = { ...poserObjet(images.get(cle), source, etat), fichier };
  changer({ objets: [...etat.objets, objet], objetChoisi: objet, choisie: null }, 'scene', 'choix');
  montrerAnneau();
}

/** N'importe laquelle, sauf celles qui y sont déjà. */
export function ajouterAuHasard() {
  const posees = new Set(etat.objets.map(({ fichier }) => fichier));
  const autres = tousLesPersonnages(etat.themes).filter(({ fichier }) => !posees.has(fichier));
  const choix = autres[Math.floor(auHasard() * autres.length)];
  return choix && ajouterDecoration(choix);
}

/** @param {(objet: object) => boolean} garder */
export function garderDecorations(garder) {
  changer({ objets: etat.objets.filter(garder), objetChoisi: null }, 'scene', 'choix');
}
