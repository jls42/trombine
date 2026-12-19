// À côté du réglage du compte à rebours : l'heure de ce PC, qui donnera minuit, et un essai pour le voir d'avance. Il ne
// sert qu'une fois par an, sans seconde chance : mieux vaut l'avoir vu marcher.

import { $, creer } from '../../commun/dom.mjs';

import { essayerMinuit } from '../minuit.mjs';

const SECONDE = 1000;

let minuterie;

const heure = () =>
  `Il est ${new Date().toLocaleTimeString('fr-FR')} à l’horloge de ce PC : c’est elle qui donne minuit.`;

export function completerMinuit() {
  const texte = $('reglage-minuit')?.closest('.reglage')?.firstElementChild;
  if (!texte) return;
  const horloge = creer('p', { className: 'horloge', textContent: heure() });
  const essai = creer('button', { type: 'button', textContent: 'Voir l’essai, en trente secondes' });
  essai.addEventListener('click', () => {
    $('reglages').close();
    essayerMinuit();
  });
  texte.append(horloge, essai);
  clearInterval(minuterie);
  minuterie = setInterval(() => {
    if ($('reglages').open) horloge.textContent = heure();
    else clearInterval(minuterie);
  }, SECONDE);
}
