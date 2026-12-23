// Le 31 décembre, l'écran est peut-être resté sur Noël : il n'y aurait ni compte à rebours, ni « Bonne année », et personne
// ne saurait pourquoi. Une question le demande, et ne revient pas si l'on répond non.

import { feteDuJour } from '../commun/calendrier.mjs';
import { $ } from '../commun/dom.mjs';
import { feteDe } from '../commun/fetes.mjs';
import { insecable } from '../commun/texte.mjs';

import { annoncer } from './annonce.mjs';
import { ecouter, etat } from './etat.mjs';
import { surUneTele } from './ici.mjs';
import { regler } from './regler.mjs';
import { estVerrouille } from './verrou.mjs';

const INTERVALLE = 10_000; // le programme est peut-être ouvert depuis la veille

let refusee = null;

/** @returns {string | undefined} la fête du jour, si ce n'est pas celle de l'écran */
function oubliee() {
  const { fete } = etat.reglages;
  const duJour = feteDuJour();
  return fete && duJour !== fete && duJour !== refusee && !estVerrouille() ? duJour : undefined;
}

/** À l'accueil, sous le choix de la fête : ailleurs, il cacherait le QR code. */
const ranger = (vue) => $(vue === 'relier' ? 'rapides' : 'messages').append($('rappel-fete'));

function actualiser() {
  const fete = oubliee();
  $('rappel-fete').hidden = !fete;
  if (fete) $('question-fete').textContent = insecable(feteDe(fete).rappel);
}

async function accepter() {
  const souci = await regler('fete', feteDuJour());
  if (souci) annoncer(souci);
}

export function brancherRappel() {
  if (etat.tele || surUneTele()) return;
  $('changer-de-fete').addEventListener('click', accepter);
  $('garder-la-fete').addEventListener('click', () => {
    refusee = feteDuJour();
    actualiser();
  });
  for (const evenement of ['liste', 'reglages']) ecouter(evenement, actualiser);
  ecouter('vue', ranger);
  setInterval(actualiser, INTERVALLE);
  ranger(etat.qrDemande ? 'relier' : 'scenes');
  actualiser();
}
