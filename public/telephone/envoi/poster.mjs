// Envoie une photo au PC, en insistant si le Wi-Fi coupe.

import { pause } from '../../commun/dom.mjs';
import { passerDevant } from '../../commun/priorite.mjs';

import { prevenir } from '../etat.mjs';
import { transmettre } from './transmettre.mjs';

const ESSAIS = [0, 1000, 2000, 4000]; // ms d'attente avant chaque essai
const MUET = 'Pas de réponse. Garde cette page ouverte\u00a0: la photo partira dès que ça revient.';

/** Refus du PC : recommencer ne servirait à rien (code périmé, image illisible…). */
export class Refus extends Error {}

function essayer({ image, cle, cadre }) {
  // La même clé à chaque essai : le PC ne gardera qu'une photo, même s'il en reçoit deux.
  const entetes = new Map([
    ['Content-Type', 'image/jpeg'],
    ['X-Envoi', cle],
  ]);
  if (cadre) entetes.set('X-Cadre', cadre);
  const suivre = (part) => prevenir('progres', { cle, part });
  return passerDevant(transmettre('/photos', { image, entetes }, suivre));
}

/** @returns {object | null} ce que dit le PC, ou null s'il faut réessayer. Lève une erreur s'il faut s'arrêter. */
function juger({ statut, corps }) {
  if (statut < 300) return corps;
  if (statut >= 500) return null;
  // Fermé aux invités pour l'instant : la photo attend, sans insister. Tout autre refus est définitif.
  const provisoire = statut === 403 && !corps.perime;
  throw new (provisoire ? Error : Refus)(corps.erreur);
}

/** Un essai après chaque délai, jusqu'à ce que l'un d'eux aboutisse. `souci` : ce qui a coincé au dernier. */
async function insister(envoi, [delai, ...suite], souci = MUET) {
  if (delai === undefined) throw new Error(souci);
  await pause(delai);
  // Le PC oublie les retraits s'il redémarre : un essai de plus remettrait la photo à l'écran.
  if (envoi.retiree) throw new Refus('Photo retirée.');
  const reponse = await essayer(envoi).catch(() => null); // coupure : on réessaie
  const recue = reponse && juger(reponse);
  // Le PC répond parfois pour dire non, quand son disque est plein par exemple.
  return recue || insister(envoi, suite, reponse?.corps.erreur ?? MUET);
}

/** @returns {Promise<{id: string, enAttente: boolean}>} ce que le PC répond */
export function poster(envoi, essais = ESSAIS) {
  envoi.enRoute = true;
  return insister(envoi, essais).finally(() => {
    envoi.enRoute = false;
  });
}
