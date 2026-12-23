// Le panneau des réglages. Il se construit tout seul à partir de la description donnée par le PC.

import { $, creer } from '../../commun/dom.mjs';
import { prendre } from '../../commun/prendre.mjs';

import { ecouter, etat } from '../etat.mjs';
import { accorderALaFete } from '../fete.mjs';
import { lire } from '../pc.mjs';
import { regler, retenir } from '../regler.mjs';
import { champLogo } from './champ-logo.mjs';
import { champVitrine } from './champ-vitrine.mjs';
import { creerChamp } from './champs.mjs';
import { completerMinuit } from './repetition-minuit.mjs';
import { brancherVitrine } from './vitrine.mjs';

/** Ceux qui s'enregistrent eux-mêmes. */
const A_PART = new Map([
  ['logo', champLogo],
  ['ecartes', champVitrine],
]);

const signaler = (souci) => ($('souci-reglages').textContent = souci);

/** Un réglage se change aussi de l'accueil ou de la vitrine : cases et listes disent toujours ce qui vaut. */
function actualiser() {
  for (const [cle, valeur] of Object.entries(etat.reglages)) {
    const champ = $(`reglage-${cle}`);
    if (champ?.type === 'checkbox') champ.checked = valeur;
    if (['select-one', 'text'].includes(champ?.type)) champ.value = valeur;
  }
  // Un réglage qui dépend d'un autre ne s'affiche que si celui-ci est actif.
  for (const ligne of document.querySelectorAll('[data-si]')) ligne.hidden = !etat.reglages[ligne.dataset.si];
  accorderALaFete();
}

function ligne([cle, description], valeur) {
  const id = `reglage-${cle}`;
  const modifier = async (voulue) => {
    const souci = await regler(cle, voulue);
    signaler(souci);
    if (!souci) return;
    if (champ.type === 'text') champ.value = prendre(etat.reglages, cle);
    actualiser(); // en panne, le champ redit ce qui vaut vraiment
  };
  const champ =
    A_PART.get(description.type)?.(valeur, (recues) => signaler(retenir(recues))) ??
    creerChamp(description, valeur, modifier);
  champ.id = id;
  const titre = creer('label', { textContent: description.titre });
  titre.setAttribute('for', id);
  const texte = creer('div', {}, titre);
  if (description.aide) texte.append(creer('p', { textContent: description.aide }));
  const rangee = creer('div', { className: 'reglage' }, texte, champ);
  if (description.si) rangee.dataset.si = description.si;
  if (description.fete) rangee.dataset.fete = description.fete;
  return rangee;
}

export async function ouvrirReglages() {
  const reponse = await lire('reglages').catch(() => null);
  if (!reponse) return;
  const { schema, valeurs } = reponse;
  etat.reglages = valeurs;
  $('liste-reglages').replaceChildren(
    ...Object.entries(schema).map((reglage) => ligne(reglage, prendre(valeurs, reglage[0]))),
  );
  completerMinuit();
  actualiser();
  $('reglages').showModal();
}

export function brancherReglages() {
  $('fermer-reglages').addEventListener('click', () => $('reglages').close());
  ecouter('reglages', actualiser);
  brancherVitrine();
}
