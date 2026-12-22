// Comment le programme est lancé : où ranger la soirée, et sur quel port. Tout passe par l'environnement :
//
//   TROMBINE_DOSSIER   photos, réglages et journal ; « donnees », à côté du programme, si rien n'est dit
//   TROMBINE_PORT      8420 si rien n'est dit ; le suivant sert la page sécurisée
//   TROMBINE_VOIE      donnée par le gardien quand il relance le programme : la voie qui est encore ouverte
//   TROMBINE_RESEAU    « ferme » : le pare-feu n'a pas d'accord pour les téléphones du Wi-Fi. Le programme n'écoute que ce PC
//   TROMBINE_PARE_FEU  le nom d'un autre pare-feu, à signaler sur l'écran
//   TROMBINE_CLE       dans l'appli Android : ce qu'il faut présenter pour voir l'écran et les photos

import fs from 'node:fs/promises';
import path from 'node:path';

import { PORT, lirePort } from './ports.mjs';

const FERME = 'ferme';

/** @param {string} programme son dossier. Celui de la soirée est créé s'il manque */
export async function lireLancement(programme, env = process.env) {
  const dossier = path.resolve(env.TROMBINE_DOSSIER || path.join(programme, 'donnees'));
  await fs.mkdir(dossier, { recursive: true });
  const reseau = { ouvert: env.TROMBINE_RESEAU !== FERME, autre: env.TROMBINE_PARE_FEU ?? '' };
  const port = lirePort(env.TROMBINE_PORT || PORT);
  return { dossier, port, voie: env.TROMBINE_VOIE || undefined, reseau, cle: env.TROMBINE_CLE || undefined };
}

/**
 * L'environnement de ce programme, plus ce que `lireLancement` relira dans celui qu'il lance.
 * @param {object} lancement
 * @param {string} lancement.dossier
 * @param {number} lancement.port
 * @param {string | null} [lancement.voie] sans voie ouverte, il reprend la dernière choisie
 * @param {{ouvert: boolean, autre: string}} [lancement.reseau]
 */
export const environnement = ({ dossier, port, voie, reseau }) => ({
  ...process.env,
  TROMBINE_DOSSIER: dossier,
  TROMBINE_PORT: String(port),
  TROMBINE_VOIE: voie ?? '', // un `null` y deviendrait le mot « null »
  TROMBINE_RESEAU: reseau?.ouvert === false ? FERME : '',
  TROMBINE_PARE_FEU: reseau?.autre ?? '',
});
