// Ce que dit le compte à rebours. Un écran compte les secondes. Une télé reliée à l'appli Android, elle, ne reçoit que des
// images et garde la sienne longtemps : on n'y écrit que ce qui reste vrai jusqu'à la suivante.

import { moment } from '../../commun/minuit.mjs';

const FINAL = 10; // les dix dernières secondes, en plus grand
const RETARD = 1600; // l'image est prise 1,6 s après l'annonce, le fondu fini : voir INSTALLATION dans EcranVirtuel.java
const PALIERS = [
  { reste: 12, avant: 'Tous ensemble !', grand: '10, 9, 8…' },
  { reste: 30, avant: 'Minuit dans moins de', grand: '30 secondes' },
  { reste: Infinity, avant: 'Minuit dans moins', grand: 'd’une minute' },
];

/** @returns {{avant: string, grand: string, final?: boolean, annee: number | null}} à la seconde près */
export function enDirect(maintenant, plan) {
  const { secondes, annee } = moment(maintenant, plan);
  return { avant: 'Minuit dans', grand: String(secondes), final: secondes <= FINAL, annee };
}

/** Écrit d'avance ce que la télé montrera : son image de la bonne année est prise à minuit, jamais avant. */
export function enImages(maintenant, plan) {
  const { secondes, annee } = moment(maintenant + RETARD, plan);
  const { avant, grand } = PALIERS.find(({ reste }) => secondes <= reste);
  return { avant, grand, annee };
}
