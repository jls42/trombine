// Les fêtes que l'on choisit sur le PC. En ajouter une : une entrée ici, puis des thèmes et des fonds qui la citent dans
// leur champ `fetes`. Sans ce champ, ils sont de Noël, la première.

import { prendre } from './prendre.mjs';

export const FETES = {
  noel: {
    nom: 'Noël',
    souhait: 'Joyeux Noël',
    une: 'Photo de Noël',
    plusieurs: 'Photos de Noël',
    plaque: 'Noël',
    jours: ['12-24', '12-25'],
    rappel: 'C’est Noël ! Passer aux images de Noël ?',
  },
  'jour-de-l-an': {
    nom: 'Le jour de l’an',
    souhait: 'Bonne année',
    une: 'Photo du Nouvel An',
    plusieurs: 'Photos du Nouvel An',
    plaque: 'Bonne année',
    anneeNouvelle: true, // en décembre, on souhaite déjà la suivante
    jours: ['12-31'],
    rappel: 'C’est le réveillon ! Passer au jour de l’an ?',
  },
};

export const PREMIERE = 'noel';

export const feteDe = (id) => prendre(FETES, Object.hasOwn(FETES, id ?? '') ? id : PREMIERE);

/** @returns {(element: {fetes?: string[]}) => boolean} vrai pour un thème ou un fond de cette fête */
export const estDe =
  (fete) =>
  ({ fetes = [PREMIERE] }) =>
    fetes.includes(fete);

/** L'année que l'on se souhaite : en décembre, c'est déjà la suivante. */
export const anneeSouhaitee = (date = new Date()) => date.getFullYear() + (date.getMonth() === 11 ? 1 : 0);

/** « Noël 2026 », « Bonne année 2027 ». */
export function plaque(id, date = new Date()) {
  const { plaque: mots, anneeNouvelle } = feteDe(id);
  return `${mots} ${anneeNouvelle ? anneeSouhaitee(date) : date.getFullYear()}`;
}

/** La page prend les couleurs de la fête : voir `data-fete` dans les feuilles de style. */
export function habiller(id) {
  document.documentElement.dataset.fete = Object.hasOwn(FETES, id ?? '') ? id : PREMIERE;
  return feteDe(id);
}
