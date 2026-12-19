// Le compte à rebours du jour de l'an : quand il commence, ce qu'il montre, quand il s'arrête. Rien ici ne touche la page :
// tout se calcule d'après l'heure qu'on lui donne, celle de l'horloge du PC.

import { anneeSouhaitee } from './fetes.mjs';

const MINUTE = 60_000;
const DECOMPTE = MINUTE; // le décompte occupe la dernière minute de l'année
const VOEUX = MINUTE; // puis « Bonne année » reste une minute
const PREVENIR = 10 * MINUTE; // avant le décompte, l'écran annonce discrètement minuit
const ESSAI = { decompte: 15_000, voeux: 12_000 };

/** Le minuit qui compte à cet instant : celui qui vient, ou celui qui vient de passer s'il se fête encore. */
export function minuitDe(maintenant) {
  const annee = new Date(maintenant).getFullYear();
  const passe = new Date(annee, 0, 1).getTime();
  return maintenant - passe < VOEUX ? passe : new Date(annee + 1, 0, 1).getTime();
}

/**
 * Le plan à jouer à cet instant, s'il y en a un : seulement pour le jour de l'an, et si le réglage n'est pas coupé.
 * @returns {{scene: 'minuit', cible: number, fin: number} | null} `cible` est minuit, `fin` le retour des photos
 */
export function planDeMinuit(maintenant, { fete, minuit } = {}) {
  if (fete !== 'jour-de-l-an' || minuit === false) return null;
  const cible = minuitDe(maintenant);
  const enCours = cible - maintenant <= DECOMPTE && maintenant < cible + VOEUX;
  return enCours ? { scene: 'minuit', cible, fin: cible + VOEUX } : null;
}

/** Le même, en raccourci et tout de suite : pour le voir avant le grand soir. */
export function planDEssai(maintenant) {
  const cible = maintenant + ESSAI.decompte;
  return { scene: 'minuit', cible, fin: cible + ESSAI.voeux, essai: true };
}

/** Ce que montre l'écran à cet instant : les secondes qui restent, ou l'année qui commence. */
export function moment(maintenant, { cible }) {
  if (maintenant >= cible) return { secondes: 0, annee: anneeSouhaitee(new Date(cible - 1)) };
  return { secondes: Math.ceil((cible - maintenant) / 1000), annee: null };
}

/** @returns {number | null} les minutes avant minuit, dans les dix qui précèdent le décompte */
export function minutesAvantMinuit(maintenant, reglages) {
  const reste = minuitDe(maintenant) - maintenant;
  // À minuit même, il y a un plan si la fête et le réglage le veulent.
  const annoncer = reste > DECOMPTE && reste <= PREVENIR && planDeMinuit(maintenant + reste, reglages);
  return annoncer ? Math.round(reste / MINUTE) : null;
}
