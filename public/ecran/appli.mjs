// La page ouverte par l'appli Android, reconnue à son « #photos ». Le téléphone qui anime est celui-ci : pas de QR code au départ.

import { ecouter } from './etat.mjs';
import { demanderQR } from './vues.mjs';

const MARQUE = '#photos';

/** Une télé « Google Cast » ne reçoit que des images : l'appli en prend une à chaque changement. Voir Diffusion.java. */
const prevenirLAppli = () => globalThis.appliTrombine?.changement();

export function reconnaitreLAppli() {
  if (location.hash !== MARQUE) return;
  document.documentElement.classList.add('appli');
  demanderQR(false);
  for (const evenement of ['plan', 'vue']) ecouter(evenement, prevenirLAppli);
  prevenirLAppli();
}
