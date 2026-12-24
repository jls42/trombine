// Le compte à rebours de minuit, puis « Bonne année ». La scène compte seule, d'après l'horloge et l'instant inscrit dans
// son plan : la télé, qui ne reçoit que ce plan, montre la même seconde que le PC, et s'arrête avec lui.

import { $ } from '../../commun/dom.mjs';

import { etat, prevenir } from '../etat.mjs';
import { teleEnImages } from '../ici.mjs';
import { faireTomber } from '../neige.mjs';
import { enDirect, enImages } from './decompte.mjs';

const OR = '240 189 91'; // la couleur --or des titres
const BATTEMENT = { duration: 450, easing: 'ease-out' };
const immobile = matchMedia('(prefers-reduced-motion: reduce)');

let plan = null;
let ecrit = null; // ce qui est à l'écran : rien ne se réécrit à chaque image
let parImages = false;
let boucle = 0;

faireTomber($('paillettes'), OR);

/** Une seconde de moins. Le chiffre grossit à peine et s'éclaire en douceur : rien ne clignote. */
function ecrire({ avant, grand, final, annee }) {
  ecrit = annee ?? grand;
  $('scene-minuit').classList.toggle('voeux', Boolean(annee));
  if (annee) {
    $('minuit-annee').textContent = annee;
    return;
  }
  $('minuit-avant').textContent = avant;
  $('minuit-chiffre').textContent = grand;
  $('minuit-chiffre').classList.toggle('final', Boolean(final));
  if (!immobile.matches && !parImages)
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
  const instant = parImages ? enImages(maintenant, plan) : enDirect(maintenant, plan);
  if ((instant.annee ?? instant.grand) !== ecrit) {
    ecrire(instant);
    if (parImages) prevenir('image');
  }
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
  parImages = teleEnImages();
  $('scene-minuit').classList.toggle('par-images', parImages);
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
