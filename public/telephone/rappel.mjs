// Dans l'appli Android, on choisit la télé et on prend ses photos sans jamais ouvrir le diaporama, où l'écran demande s'il faut
// passer au jour de l'an : à minuit, la télé resterait sur Noël. La question se pose donc aussi sur la page des photos, mais
// seulement sur le téléphone qui porte l'appli.

import { preparerLaQuestion } from '../commun/rappel.mjs';

import { direLaCoupure, porteLAppli } from './coupure.mjs';
import { ecouter, etat } from './etat.mjs';
import { verifierLiaison } from './liaison.mjs';
import { dire } from './phrase.mjs';

const DELAI = 5000;

/** Le même réglage que sur l'écran. L'appli a donné sa clé à cette page, voir lib/acces.mjs : les autres téléphones ne l'ont pas. */
const regler = (cle, valeur) =>
  fetch('/api/ecran/reglages', {
    method: 'POST',
    headers: { 'X-Trombine': 'ecran' },
    body: JSON.stringify({ cle, valeur }),
    signal: AbortSignal.timeout(DELAI),
  });

async function passerA(fete) {
  const reponse = await regler('fete', fete).catch(() => null);
  dire(reponse?.ok ? undefined : direLaCoupure());
  await verifierLiaison(); // le titre et les thèmes suivent aussitôt
}

export const brancherRappel = () =>
  ecouter('liaison', preparerLaQuestion({ permise: porteLAppli, choisie: () => etat.pc.fete, passerA }));
