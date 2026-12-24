// Ce que les téléphones proposent, dans le panneau des réglages : un bouton, qui ouvre la vitrine.

import { $, creer } from '../../commun/dom.mjs';
import { accorder } from '../../commun/texte.mjs';

import { etat } from '../etat.mjs';
import { ouvrirVitrine } from './vitrine.mjs';

/** Le bouton du panneau des réglages, et ce qu'il dit du choix en cours. */
export function champVitrine() {
  const bouton = creer('button', { type: 'button' });
  const dire = () => {
    const nombre = etat.reglages.ecartes.length;
    const choix = nombre === 0 ? 'Tout est proposé' : accorder(nombre, 'retiré');
    bouton.textContent = `${choix} : choisir`;
  };
  bouton.addEventListener('click', ouvrirVitrine);
  $('vitrine').addEventListener('close', dire);
  dire();
  return bouton;
}
