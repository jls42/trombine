// Vérifie régulièrement que le PC répond, et l'affiche en haut de la page.

import { $ } from '../commun/dom.mjs';

import { direLaCoupure } from './coupure.mjs';
import { changer, prevenir } from './etat.mjs';
import { demander } from './pc.mjs';

const INTERVALLE = 8000;
const PERIME = "Ce lien n'est plus bon : scanne de nouveau le QR code.";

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
