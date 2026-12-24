// La pause. Elle se voit, et dit si des photos attendent : leur téléphone vient d'annoncer qu'elles passeront à l'écran.

import { $ } from '../commun/dom.mjs';
import { accorder } from '../commun/texte.mjs';

import { ecouter, etat } from './etat.mjs';
import { regie } from './regie.mjs';

function afficher() {
  const { nouvelles } = regie.programme;
  const attente = nouvelles > 0 ? `, ${accorder(nouvelles, 'nouvelle')}` : '';
  $('pause').hidden = !regie.enPause;
  $('pause').firstChild.textContent = `En pause${attente} `;
}

export function basculerPause() {
  regie.enPause = !regie.enPause;
  $('b-pause').firstChild.textContent = regie.enPause ? 'Reprendre ' : 'Pause ';
  regie.echeance = performance.now() + Number(etat.reglages.duree) * 1000;
  afficher();
}

export const suivrePause = () => ecouter('liste', afficher);
