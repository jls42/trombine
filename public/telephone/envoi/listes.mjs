// Les deux listes de l'accueil : les photos en attente du PC, et celles qu'il a reçues.

import { $, creer } from '../../commun/dom.mjs';
import { compter } from '../../commun/texte.mjs';

import { etat } from '../etat.mjs';
import { peutGarder } from '../permissions.mjs';
import { boutonRetirer } from './bouton-retirer.mjs';
import { ligne } from './ligne.mjs';

const RECUES = 20; // au-delà, les plus anciennes quittent la liste

/** clé d'envoi -> envoi, de la plus ancienne à la plus récente */
export const envois = { enAttente: new Map(), recus: new Map(), retraits: new Set() };

/** Dépanne si le PC ne revient pas : la photo passe dans le téléphone, puis par le câble. */
function lienGarder({ adresse }) {
  const proprietes = { href: adresse, download: 'photo-souvenir.jpg', textContent: 'Garder' };
  return creer('a', { ...proprietes, className: 'petit', hidden: !peutGarder({ sansReponse: true }) });
}

/** @param {(envoi: object) => void} retirer ce que fait le bouton « Retirer » de chaque photo */
export function afficherListes(retirer) {
  const { enAttente, recus, retraits } = envois;
  for (const [cle, ancien] of [...recus].slice(0, -RECUES)) {
    URL.revokeObjectURL(ancien.adresse);
    recus.delete(cle);
  }
  // Le même d'un dessin à l'autre, jusqu'à celui des photos reçues : un neuf oublierait qu'on l'a déjà touché une fois.
  const bouton = (envoi) => (envoi.bouton ??= boutonRetirer(() => retirer(envoi)));
  $('en-attente').hidden = enAttente.size === 0;
  $('liste-en-attente').replaceChildren(
    ...[...enAttente.values()].map((envoi) => ligne(envoi, lienGarder(envoi), bouton(envoi))),
  );
  $('envoyees').hidden = recus.size === 0;
  $('liste-envoyees').replaceChildren(
    ...[...recus.values()].reverse().map((envoi) => ligne(envoi, bouton(envoi))),
  );
  $('retraits').hidden = retraits.size === 0;
  // Rescanner ouvre parfois une page qui n'en saura rien. Sans nommer de touche : elle effacerait la photo d'un autre.
  const sinon = etat.pc.appli ? '' : ', ou sur le PC si ça dure';
  $('retraits').textContent =
    `${compter(retraits.size, 'photo')} à effacer dès que la liaison revient${sinon}.`;
}
