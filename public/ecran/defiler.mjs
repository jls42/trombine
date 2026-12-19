// Les commandes qui choisissent ce qu'on voit : photo d'avant, d'après, mur, sapin, boule à neige.

import { etat } from './etat.mjs';
import { jouer, regie } from './regie.mjs';
import { demanderQR } from './vues.mjs';

/** Demander une photo ou une scène, c'est aussi quitter le QR code. Pendant le compte à rebours, rien ne le chasse. */
function passerA(plan) {
  if (etat.photos.size === 0 || etat.minuit) return;
  demanderQR(false);
  void jouer(plan);
}

export function aller(pas) {
  if (regie.occupee || etat.minuit) return; // deux appuis rapprochés sauteraient une photo sans la montrer
  passerA({ scene: 'une', id: regie.programme.voisine(pas, regie.plan?.id) });
}

export const montrer = (scene) => passerA({ scene });

/** La photo qui est à l'écran passe dans la boule à neige. */
export const mettreSousVerre = () =>
  passerA({ scene: 'globe', id: regie.plan?.id ?? regie.programme.voisine(1) });
