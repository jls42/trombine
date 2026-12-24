// Quel jour on est, pour les fêtes : celle qui se fête aujourd'hui, d'après l'horloge de ce PC.

import { FETES } from './fetes.mjs';

const deuxChiffres = (nombre) => String(nombre).padStart(2, '0');

/** @returns {string | undefined} l'identifiant de la fête de ce jour, s'il y en a une */
export function feteDuJour(date = new Date()) {
  const jour = `${deuxChiffres(date.getMonth() + 1)}-${deuxChiffres(date.getDate())}`;
  const [id] = Object.entries(FETES).find(([, { jours }]) => jours.includes(jour)) ?? [];
  return id;
}
