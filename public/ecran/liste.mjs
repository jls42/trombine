// Relit chaque seconde ce que le PC a reçu.

import { $ } from '../commun/dom.mjs';

import { etat, prevenir } from './etat.mjs';
import { lire } from './pc.mjs';

const INTERVALLE = 1000;
const PANNES_TOLEREES = 10; // un redémarrage du programme prend quelques secondes ; un raté isolé ne se dit pas

let pannes = 0;
let dejaLue = false;
let suivi;

function noter({ photos, reglages, enAttente, visites, reseauChange, dossierRefait }) {
  const avant = etat.photos;
  const nouvelle = photos.some(({ id }) => !avant.has(id));
  // À l'ouverture, le QR code reste : on vient de lancer le programme, et on cherche justement à relier un téléphone.
  const signeDeVie = dejaLue && (nouvelle || visites > etat.visites);
  dejaLue = true;
  etat.photos = new Map(photos.map((photo) => [photo.id, photo]));
  Object.assign(etat, { reglages, enAttente });
  if (signeDeVie) prevenir('signe-de-vie');
  etat.visites = visites;
  $('reseau').hidden = !reseauChange || etat.qrDemande;
  $('dossier-refait').hidden = !dossierRefait;
  for (const id of avant.keys()) if (!etat.photos.has(id)) prevenir('retiree', id);
  prevenir('liste');
}

/** Arrêté, le programme ne répond pas. S'il ne lit plus le disque, il répond, mais par une erreur : la liste d'avant reste. */
function direLaPanne(liste) {
  pannes = liste?.photos ? 0 : pannes + 1;
  const dure = pannes >= PANNES_TOLEREES;
  $('panne').hidden = !dure || Boolean(liste);
  $('illisible').hidden = !dure || !liste;
}

export async function relire() {
  const liste = await lire('liste').catch(() => null);
  direLaPanne(liste);
  if (liste?.photos) noter(liste);
}

export async function suivreLaListe() {
  await relire();
  suivi = setInterval(relire, INTERVALLE);
}

export const arreterLeSuivi = () => clearInterval(suivi);
