// Le compte à rebours de minuit, puis « Bonne année ». La scène compte seule, d'après l'horloge et l'instant inscrit dans
// son plan : la télé, qui ne reçoit que ce plan, montre la même seconde que le PC, et s'arrête avec lui.

import { $ } from '../../commun/dom.mjs';
import { moment } from '../../commun/minuit.mjs';

import { etat, prevenir } from '../etat.mjs';
import { faireTomber } from '../neige.mjs';

const OR = '240 189 91'; // la couleur --or des titres
const FINAL = 10; // les dix dernières secondes, en plus grand
const BATTEMENT = { duration: 450, easing: 'ease-out' };
const immobile = matchMedia('(prefers-reduced-motion: reduce)');

let plan = null;
let ecrit = null; // ce qui est à l'écran : rien ne se réécrit à chaque image
let boucle = 0;

faireTomber($('paillettes'), OR);

/** Une seconde de moins. Le chiffre grossit à peine et s'éclaire en douceur : rien ne clignote. */
function ecrire({ secondes, annee }) {
  ecrit = annee ?? secondes;
  $('scene-minuit').classList.toggle('voeux', Boolean(annee));
  if (annee) {
    $('minuit-annee').textContent = annee;
    return;
  }
  $('minuit-chiffre').textContent = secondes;
  $('minuit-chiffre').classList.toggle('final', secondes <= FINAL);
  if (!immobile.matches)
    $('minuit-chiffre').animate({ opacity: [0.7, 1], transform: ['scale(1.04)', 'scale(1)'] }, BATTEMENT);
}

function compter() {
  if (!plan) return;
  const maintenant = Date.now();
  if (maintenant >= plan.fin) {
    // L'heure est passée : la scène s'efface d'elle-même, même si plus rien ne vient la remplacer.
    $('scene-minuit').classList.remove('visible');
    vider();
    return;
  }
  const instant = moment(maintenant, plan);
  if ((instant.annee ?? instant.secondes) !== ecrit) ecrire(instant);
  boucle = requestAnimationFrame(compter);
}

/** Un panneau resté ouvert passe devant tout, et cacherait minuit à la salle. L'affiche en préparation, elle, continue. */
function fermerLesPanneaux() {
  for (const panneau of document.querySelectorAll('dialog[open]')) panneau.close();
}

export function montrer(nouveau) {
  fermerLesPanneaux();
  plan = nouveau;
  ecrit = null;
  etat.minuit = true;
  document.documentElement.classList.add('minuit-en-cours');
  prevenir('minuit');
  cancelAnimationFrame(boucle);
  boucle = requestAnimationFrame(compter);
}

export function vider() {
  if (!plan) return;
  cancelAnimationFrame(boucle);
  plan = null;
  etat.minuit = false;
  document.documentElement.classList.remove('minuit-en-cours');
  prevenir('minuit');
}
