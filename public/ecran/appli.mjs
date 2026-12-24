// La page ouverte par l'appli Android, reconnue à son « #photos ». Le téléphone qui anime est celui-ci : pas de QR code au départ.

import { $ } from '../commun/dom.mjs';

import { ecouter } from './etat.mjs';
import { dansLAppli, teleEnImages } from './ici.mjs';
import { demanderQR } from './vues.mjs';

const CODE = 'Ce code donne les mêmes droits que ce téléphone. Pour les autres : « Photos des invités ».';
const RELANCER = 'Quitte, puis rouvre Trombine.'; // ni clavier, ni bureau

/** Une télé « Google Cast » ne reçoit que des images : l'appli en prend une à chaque changement. Voir Diffusion.java. */
const prevenirLAppli = () => globalThis.appliTrombine?.changement();

export function reconnaitreLAppli() {
  if (!dansLAppli) return;
  document.documentElement.classList.add('appli');
  document.documentElement.classList.toggle('en-images', teleEnImages());
  $('reserve-code').textContent = CODE;
  for (const remede of document.querySelectorAll('.relancer')) remede.textContent = RELANCER;
  demanderQR(false);
  for (const evenement of ['plan', 'vue', 'invites', 'image', 'retiree']) ecouter(evenement, prevenirLAppli);
  prevenirLAppli();
}
