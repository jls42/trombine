// Sur le téléphone principal : accepter ou refuser les photos des invités, une par une.

import { $, pause } from '../../commun/dom.mjs';

import { verifierLiaison } from '../liaison.mjs';
import { demander } from '../pc.mjs';
import { accueillir, montrer, visible } from '../vues.mjs';
import { brancherAnnonce } from './annonce.mjs';
import { chercherSuivante } from './suivante.mjs';

const TERMINE = 'Toutes les photos des invités sont vues.';
const COUPE = 'Pas de réponse. Réessaie dans un instant.';
const REGARDER = 900; // ms avant de pouvoir décider : le temps de voir la photo

let proposee = null; // la photo réellement affichée : la seule qu'on puisse accepter ou refuser
let tour = 0; // une réponse en retard ne doit pas remplacer la photo suivante

function montrerPhoto(adresse) {
  const image = $('validation-photo');
  URL.revokeObjectURL(image.src);
  if (adresse) image.src = adresse;
  else image.removeAttribute('src');
}

/** @param {object | null} photo celle sur laquelle on peut décider ; « Afficher » demande qu'elle soit lisible */
function autoriser(photo, lisible = false) {
  proposee = photo;
  $('refuser').disabled = !photo;
  $('accepter').disabled = !lisible;
}

async function proposerSuivante() {
  tour += 1;
  const monTour = tour;
  autoriser(null);
  montrerPhoto(null);
  const suivante = await chercherSuivante().catch(() => COUPE);
  if (monTour !== tour) return;
  if (!suivante?.photo) {
    await verifierLiaison();
    if (visible('validation')) accueillir(suivante ?? TERMINE);
    return;
  }
  montrerPhoto(suivante.adresse);
  // Le second appui d'un doigt nerveux visait la photo d'avant : il ne décide pas pour celle-ci.
  await pause(REGARDER);
  if (monTour === tour) autoriser(suivante.photo, suivante.adresse !== null);
}

async function decider(method) {
  if (!proposee) return;
  const { id } = proposee;
  autoriser(null);
  await demander(`/attente/${id}`, { method }).catch(() => null);
  await proposerSuivante();
}

export function brancherValidation() {
  brancherAnnonce(() => {
    montrer('validation');
    void proposerSuivante();
  });
  $('accepter').addEventListener('click', () => decider('POST'));
  $('refuser').addEventListener('click', () => decider('DELETE'));
  $('plus-tard').addEventListener('click', () => accueillir());
}
