// Le voyage : derrière les gens, le mur de la salle laisse la place au lieu choisi.
//
// La photo d'abord, le lieu ensuite. Rien ne l'attend, et si le modèle ne se charge pas, elle reste telle quelle.

import { $, imagePeinte, pause } from '../commun/dom.mjs';
import { decouper } from '../moteur/fond/decouper.mjs';
import { imageDuFond } from '../moteur/fond/lieux.mjs';

import { conseilDArrivee } from './conseils.mjs';
import { changer, etat, prevenir } from './etat.mjs';
import { signaler } from './pc.mjs';

const PATIENCE = 6000; // ms : au-delà, la photo part sans son lieu

let enRoute = Promise.resolve();
let essai = {}; // la photo déjà découpée, et le nombre de visages d'alors

/** Une seule fois par photo, sauf si un visage s'ajoute. Sans visage, il n'y a personne à emmener. */
function aDecouper({ source, poses, gens }) {
  const deja = essai.source === source && essai.nombre === poses.length;
  return Boolean(source) && !gens && poses.length > 0 && !deja;
}

/** Découpe les gens de la photo en cours. */
async function decoller() {
  const { source, poses } = etat;
  if (!aDecouper(etat)) return;
  essai = { source, nombre: poses.length };
  $('attente').textContent = 'La magie arrive…';
  $('attente').hidden = false;
  await imagePeinte();
  if (source !== etat.source) return; // refaite entre-temps
  const debut = performance.now();
  const silhouettes = await decouper(source, poses, (part) => {
    if (part < 1 && source === etat.source)
      $('attente').textContent = `La magie arrive… ${Math.round(part * 100)} %`;
  });
  if (source !== etat.source) return; // une autre photo a pris sa place
  signaler(`lieu ${silhouettes ? 'posé' : 'refusé'} en ${Math.round(performance.now() - debut)} ms`);
  $('attente').hidden = true;
  etat.gens = silhouettes;
  if (!etat.fond) return; // passée « Sans fond » entre-temps, la photo ne bouge pas
  const aide = $('aide-retouche');
  aide.textContent = conseilDArrivee(aide.textContent, etat);
  if (silhouettes) prevenir('depart');
}

/** Une fois les visages connus. @returns {Promise<void>} toujours tenue, même sans lieu */
export function partir() {
  if (etat.fond) {
    enRoute = enRoute.then(decoller).catch((error) => {
      essai = {}; // un fichier perdu en route : on pourra réessayer
      $('attente').hidden = true;
      signaler(`lieu impossible : ${error?.message ?? error}`);
    });
  }
  return enRoute;
}

/** Avant d'envoyer : le lieu est là, ou on a assez attendu. */
export const arriver = () => Promise.race([enRoute, pause(PATIENCE)]);

/** Sans effet « Sans fond ». L'ancien lieu reste affiché tant que l'autre n'est pas là. @param {object | null} voulu */
export async function changerDeFond(voulu) {
  const fond = etat.sansFond ? null : voulu;
  changer({ fond }, 'choix');
  const lieu = fond && (await imageDuFond(fond).catch((error) => signaler(`fond non chargé : ${error}`)));
  if (etat.fond?.id !== fond?.id || (fond && !lieu)) return; // un autre choix, ou un lieu retiré depuis le PC
  changer({ lieu }, 'scene');
  await partir();
}
