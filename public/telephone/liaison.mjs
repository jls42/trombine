// Vérifie régulièrement que le PC répond, et l'affiche en haut de la page.

import { $ } from '../commun/dom.mjs';

import { changer, prevenir } from './etat.mjs';
import { demander, parInternet } from './pc.mjs';
import { peutGarder } from './permissions.mjs';

const INTERVALLE = 8000;
const PERIME = "Ce lien n'est plus bon : scanne de nouveau le QR code.";
// Un téléphone ne revient pas de lui-même sur un Wi-Fi sans Internet, comme celui que crée le PC.
const WIFI = 'Pas de réponse. Es-tu sur le bon Wi-Fi\u00a0?';

/** Si le PC a changé d'adresse, la page du nouveau code est un autre site : les photos qui attendent dans celle-ci n'y sont pas. */
function direLaCoupure() {
  if (parInternet) return 'Pas de réponse. Vérifie Internet, ici et sur le PC.';
  if ($('en-attente').hidden) return `${WIFI} Au besoin, rescanne le code.`;
  if (peutGarder({ sansReponse: true })) return `${WIFI} Garde tes photos avant de rescanner.`;
  return `${WIFI} Garde cette page ouverte.`;
}

function afficher(texte, coupee) {
  $('liaison').textContent = texte;
  $('liaison').classList.toggle('coupee', coupee);
}

export async function verifierLiaison() {
  if (document.hidden) return;
  try {
    const reponse = await demander('/etat', { delai: 4000 });
    const corps = await reponse.json();
    if (reponse.ok) {
      afficher(corps.appli ? 'Prêt' : 'Relié au PC', false); // l'appli Android, elle, se passe de PC
      changer({ pc: corps }, 'liaison', 'pc-revenu');
      return;
    }
    afficher(corps.perime ? PERIME : corps.erreur, true);
    prevenir(corps.perime ? 'lien-perime' : 'acces-ferme');
  } catch {
    afficher(direLaCoupure(), true);
  }
}

export function surveillerLiaison() {
  setInterval(verifierLiaison, INTERVALLE);
  document.addEventListener('visibilitychange', verifierLiaison);
  return verifierLiaison();
}
