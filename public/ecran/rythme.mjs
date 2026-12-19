// Le rythme du diaporama : combien de temps un plan reste à l'écran.

import { etat } from './etat.mjs';

/** Par rapport à une photo ordinaire : le réglage de la vitesse change donc tout, du mur à la boule à neige. */
const NOUVELLE = 1.5;
const GRANDE_SCENE = 3;
const GLOBE = 1.5;
const MINIMUM_GLOBE = 8000; // ms : le temps que la neige retombe
const MINIMUM = 2500; // une nouvelle photo n'en chasse pas une autre plus vite que ça

/** @returns {number} en millisecondes */
export function duree({ scene, id, nouvelle, fin }) {
  if (scene === 'minuit') return Math.max(0, fin - Date.now()); // jusqu'au retour des photos, à l'horloge
  const ordinaire = Number(etat.reglages.duree) * 1000;
  if (!id) return ordinaire * GRANDE_SCENE;
  if (scene === 'globe') return Math.max(MINIMUM_GLOBE, ordinaire * GLOBE);
  return nouvelle ? ordinaire * NOUVELLE : ordinaire;
}

/** Le temps du plan est passé, ou une nouvelle photo attend son tour. Minuit, lui, ne cède qu'à l'horloge. */
export function estTemps({ figeeJusqua, programme, depuis, echeance, plan }, maintenant) {
  if (plan?.scene === 'minuit') return Date.now() >= plan.fin;
  if (maintenant < figeeJusqua) return false;
  const presse = programme.nouvelles > 0 && maintenant > depuis + MINIMUM;
  return presse || maintenant > echeance;
}
