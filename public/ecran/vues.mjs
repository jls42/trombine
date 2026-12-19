// Trois vues : relier le téléphone, attendre la première photo, montrer les photos.

import { $ } from '../commun/dom.mjs';

import { ecouter, etat, prevenir } from './etat.mjs';

const VUES = ['relier', 'attente', 'scenes'];

function choisir() {
  if (etat.minuit) return 'scenes'; // le compte à rebours passe avant tout, QR code compris
  if (etat.qrDemande) return 'relier';
  return etat.photos.size === 0 ? 'attente' : 'scenes';
}

function actualiser() {
  const vue = choisir();
  if (!$(vue).hidden) return;
  for (const nom of VUES) $(nom).hidden = nom !== vue;
  prevenir('vue', vue);
}

export function demanderQR(demande) {
  etat.qrDemande = demande;
  actualiser();
}

/** Le programme est arrêté : plus rien à montrer. */
export function direAdieu() {
  for (const nom of [...VUES, 'barre', 'invites']) $(nom).hidden = true;
  $('adieu').hidden = false;
}

export function brancherVues() {
  for (const evenement of ['liste', 'minuit']) ecouter(evenement, actualiser);
  // Le QR code quitte l'écran dès qu'un téléphone s'en est servi, et laisse passer les photos.
  ecouter('signe-de-vie', () => demanderQR(false));
}
