// Vérifie régulièrement que le PC répond, et l'affiche en haut de la page.

import { $ } from '../commun/dom.mjs';

import { changer, prevenir } from './etat.mjs';
import { demander, parInternet } from './pc.mjs';

const INTERVALLE = 8000;
/** Dans l'appli Android, le programme est dans ce téléphone : il n'y a pas de PC. */
const RELIE = location.hostname === 'localhost' ? 'Prêt' : 'Relié au PC';
const PERIME = "Ce lien n'est plus bon : scanne de nouveau le QR code.";
const COUPE = parInternet
  ? 'Le PC ne répond pas. Vérifie Internet, ici et sur le PC.'
  : // Un téléphone ne revient pas de lui-même sur un Wi-Fi sans Internet, comme celui que crée le PC.
    'Le PC ne répond pas. Es-tu toujours sur le même Wi-Fi que lui ? Au besoin, rescanne son code.';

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
      afficher(RELIE, false);
      changer({ pc: corps }, 'liaison', 'pc-revenu');
      return;
    }
    afficher(corps.perime ? PERIME : corps.erreur, true);
    prevenir(corps.perime ? 'lien-perime' : 'acces-ferme');
  } catch {
    afficher(COUPE, true);
  }
}

export function surveillerLiaison() {
  setInterval(verifierLiaison, INTERVALLE);
  document.addEventListener('visibilitychange', verifierLiaison);
  return verifierLiaison();
}
