// Les mots du bilan de fin de soirée et de l'affiche : quand les photos ont été prises, « de 20 h 12 à 0 h 47 », et ce
// que l'affiche porte en titre. Rien ici ne touche la page.

import { feteDe } from '../../commun/fetes.mjs';
import { compter } from '../../commun/texte.mjs';

const JOUR = 24 * 60 * 60 * 1000;

const heure = (date) => `${date.getHours()} h ${String(date.getMinutes()).padStart(2, '0')}`;

/** « 24 décembre », « 1er janvier », avec l'année si on la demande. */
function jour(date, avecAnnee = false) {
  const options = { day: 'numeric', month: 'long', ...(avecAnnee && { year: 'numeric' }) };
  return date.toLocaleDateString('fr-FR', options).replace(/^1 /, '1er ');
}

/** @param {number[]} dates en millisecondes @returns {string} vide s'il n'y a aucune photo */
export function heures(dates) {
  if (dates.length === 0) return '';
  const [premiere, derniere] = [Math.min(...dates), Math.max(...dates)].map((ms) => new Date(ms));
  if (derniere - premiere >= JOUR) return `du ${jour(premiere)} au ${jour(derniere)}`;
  if (heure(premiere) === heure(derniere)) return `à ${heure(premiere)}`;
  return `de ${heure(premiere)} à ${heure(derniere)}`;
}

/**
 * Le jour de la soirée, pour l'affiche : « 24 décembre 2026 », même si elle a passé minuit. Sur plusieurs jours,
 * « du 24 au 26 décembre 2026 ».
 */
export function jours(dates) {
  if (dates.length === 0) return '';
  const [premiere, derniere] = [Math.min(...dates), Math.max(...dates)].map((ms) => new Date(ms));
  if (derniere - premiere < JOUR) return jour(premiere, true);
  const autreAnnee = premiere.getFullYear() !== derniere.getFullYear();
  return `du ${jour(premiere, autreAnnee)} au ${jour(derniere, true)}`;
}

/** Le petit mot de la soirée en titre, sinon le souhait de la fête ; puis le jour et le nombre de photos. */
export function textesDeLAffiche(photos, { message, fete }) {
  const sousTitre = `${jours(photos.map(({ date }) => date))} · ${compter(photos.length, 'photo')}`;
  return { titre: message || feteDe(fete).souhait, sousTitre };
}
