// Le 31 décembre, l'écran est peut-être resté sur Noël : il n'y aurait ni compte à rebours, ni « Bonne année », et personne
// ne saurait pourquoi. Une question le demande, et ne revient pas si l'on répond non.

import { $ } from '../commun/dom.mjs';
import { preparerLaQuestion } from '../commun/rappel.mjs';

import { annoncer } from './annonce.mjs';
import { ecouter, etat } from './etat.mjs';
import { surUneTele } from './ici.mjs';
import { regler } from './regler.mjs';
import { estVerrouille } from './verrou.mjs';

const INTERVALLE = 10_000; // le programme est peut-être ouvert depuis la veille

/** À l'accueil, sous le choix de la fête : ailleurs, il cacherait le QR code. */
const ranger = (vue) => $(vue === 'relier' ? 'rapides' : 'messages').append($('rappel-fete'));

/** « regler » ne lance jamais d'erreur : ce qui a coincé lui revient en texte, et se lit à l'écran. */
const passerA = async (fete) => {
  const souci = await regler('fete', fete);
  if (souci) annoncer(souci);
};

export function brancherRappel() {
  if (etat.tele || surUneTele()) return;
  const actualiser = preparerLaQuestion({
    permise: () => Boolean(etat.reglages.fete) && !estVerrouille(),
    choisie: () => etat.reglages.fete,
    passerA,
  });
  for (const evenement of ['liste', 'reglages']) ecouter(evenement, actualiser);
  ecouter('vue', ranger);
  setInterval(actualiser, INTERVALLE);
  ranger(etat.qrDemande ? 'relier' : 'scenes');
  actualiser();
}
