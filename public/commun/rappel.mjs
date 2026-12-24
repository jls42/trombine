// « C'est le réveillon ! Passer au jour de l'an ? » : la question d'un jour de fête, quand Trombine est resté sur une autre.
// Elle se pose sur l'écran, et dans l'appli Android sur la page des photos. Un « Non » vaut jusqu'à ce que la page se rouvre.

import { feteDuJour } from './calendrier.mjs';
import { $ } from './dom.mjs';
import { feteDe } from './fetes.mjs';
import { insecable } from './texte.mjs';

/**
 * @param {{permise: () => boolean, choisie: () => string, passerA: (fete: string) => unknown}} page si la question peut se
 *   poser maintenant, la fête en cours, et comment en changer
 * @returns {() => void} à appeler chaque fois que la réponse a pu changer
 */
export function preparerLaQuestion({ permise, choisie, passerA }) {
  let refusee = null;
  function actualiser() {
    const duJour = feteDuJour();
    const oubliee = duJour && permise() && ![choisie(), refusee].includes(duJour);
    $('rappel-fete').hidden = !oubliee;
    if (oubliee) $('question-fete').textContent = insecable(feteDe(duJour).rappel);
  }
  $('changer-de-fete').addEventListener('click', () => passerA(feteDuJour()));
  $('garder-la-fete').addEventListener('click', () => {
    refusee = feteDuJour();
    actualiser();
  });
  return actualiser;
}
