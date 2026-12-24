// Les pastilles posées sur la photo : elles agissent sur ce que le doigt a désigné, une personne ou une décoration.

import { $ } from '../commun/dom.mjs';
import { prendre } from '../commun/prendre.mjs';
import { peutPartir } from '../moteur/fond/transporter.mjs';

import { AIDE_DECORATION, AIDE_TOUS, conseilDUnePersonne } from './conseils.mjs';
import { garderDecorations } from './decorations.mjs';
import { changer, ecouter, etat } from './etat.mjs';
import { reglerLeFond } from './fond.mjs';
import { ajouterUnePersonne, enleverLaPersonne } from './personnes.mjs';

const VISIBLES = {
  ajouter: ({ objetChoisi }) => !objetChoisi,
  enlever: ({ choisie, objetChoisi }) => choisie || objetChoisi,
  reduire: ({ choisie, objetChoisi }) => choisie || objetChoisi,
  agrandir: ({ choisie, objetChoisi }) => choisie || objetChoisi,
  tous: ({ choisie, poses }) => choisie && poses.length > 1,
  miroir: ({ objetChoisi }) => objetChoisi,
  derriere: (tout) => tout.objetChoisi && peutPartir(tout),
  fond: ({ choisie, objetChoisi, fonds }) => !choisie && !objetChoisi && fonds.length > 0,
  decor: ({ objetChoisi }) => !objetChoisi,
};

function afficher() {
  for (const [id, visible] of Object.entries(VISIBLES)) $(id).hidden = !visible(etat);
  const { choisie, objetChoisi, decor, fond } = etat;
  const aide = $('aide-retouche');
  $('fond').setAttribute('aria-pressed', String(Boolean(fond)));
  $('decor').setAttribute('aria-pressed', String(decor));
  $('derriere').textContent = objetChoisi?.derriere ? 'Devant' : 'Derrière';
  if (choisie) aide.textContent = conseilDUnePersonne(aide.textContent, etat);
  if (objetChoisi) aide.textContent = AIDE_DECORATION;
}

function enlever() {
  const { objetChoisi } = etat;
  if (objetChoisi) garderDecorations((objet) => objet !== objetChoisi);
  else enleverLaPersonne();
}

/** @param {'miroir' | 'derriere'} cote */
function basculer(cote) {
  Object.assign(etat.objetChoisi, { [cote]: !prendre(etat.objetChoisi, cote) });
  changer({}, 'scene', 'choix');
}

export function brancherPastilles() {
  $('ajouter').addEventListener('click', ajouterUnePersonne);
  $('enlever').addEventListener('click', enlever);
  $('tous').addEventListener('click', () => {
    changer({ choisie: null }, 'dessin', 'choix');
    $('aide-retouche').textContent = AIDE_TOUS;
  });
  $('miroir').addEventListener('click', () => basculer('miroir'));
  $('derriere').addEventListener('click', () => basculer('derriere'));
  $('fond').addEventListener('click', () => reglerLeFond(Boolean(etat.fond)));
  $('decor').addEventListener('click', () => changer({ decor: !etat.decor }, 'scene', 'choix'));
  ecouter('choix', afficher);
}
