// Fin de soirée : le bilan, l'affiche, ouvrir le dossier des photos, quitter. Rien ici ne les efface, un clic de trop
// perdrait toute la soirée : qui veut les supprimer le fait dans leur dossier.

import { $ } from '../../commun/dom.mjs';
import { compter } from '../../commun/texte.mjs';

import { heures } from '../affiche/mots.mjs';
import { etat } from '../etat.mjs';
import { agir } from '../pc.mjs';
import { faireAffiche, preparerAffiche } from './affiche.mjs';
import { brancherAttente, montrerAttente } from './non-validees.mjs';
import { quitter } from './quitter.mjs';

export function ouvrirFin() {
  const quand = heures([...etat.photos.values()].map(({ date }) => date));
  const suite = quand ? `, ${quand}` : '';
  $('fin-bilan').textContent = `${compter(etat.photos.size, 'photo')} à l'écran${suite}.`;
  preparerAffiche();
  montrerAttente();
  $('fin').showModal();
}

async function garder() {
  if (document.fullscreenElement) await document.exitFullscreen();
  await agir('ouvrir-dossier').catch(() => null);
  $('fin').close();
}

export function brancherFin() {
  brancherAttente();
  $('fin-annuler').addEventListener('click', () => $('fin').close());
  $('fin-garder').addEventListener('click', garder);
  $('fin-affiche').addEventListener('click', faireAffiche);
  $('fin-quitter').addEventListener('click', quitter);
}
