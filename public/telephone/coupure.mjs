// Ce que dit le téléphone quand le PC ne répond plus : finir la photo, la garder, et seulement ensuite rescanner.
//
// Si le PC a changé d'adresse, la page du nouveau code est un autre site pour le navigateur : rien de ce qui attend dans
// celle-ci n'y est. Et Chrome la ferme parfois de lui-même, quand le même appareil photo ouvre un nouveau lien.

import { $ } from '../commun/dom.mjs';

import { etat } from './etat.mjs';
import { parInternet } from './pc.mjs';
import { peutGarder } from './permissions.mjs';

const MUET = 'Pas de réponse.';
const FINIR = 'Finis ta photo, elle attendra ici.'; // en retouche, elle n'est encore gardée nulle part
const GARDER = 'Avant de rescanner, touche «\u00a0Garder\u00a0» à l’accueil.';
const RESTER = 'Au besoin, rescanne sans fermer cette page.';
const RESCANNER = 'Au besoin, rescanne le code.';
// Un téléphone ne revient pas de lui-même sur un Wi-Fi sans Internet, comme celui que crée le PC.
const WIFI = { longue: 'Es-tu sur le bon Wi-Fi\u00a0?', courte: 'Bon Wi-Fi\u00a0?' };
// Un tunnel rouvert, lui, a toujours une autre adresse.
const INTERNET = { longue: 'Vérifie Internet, ici et sur le PC.', courte: 'Internet marche\u00a0?' };
const PISTE = parInternet ? INTERNET : WIFI;

/** L'appli Android est son propre PC, et se relance seule. Les autres téléphones, eux, la joignent par le Wi-Fi. */
export const porteLAppli = () => etat.pc.appli && location.hostname === 'localhost';

export function direLaCoupure() {
  if (porteLAppli()) return `${MUET} Patiente un instant.`;
  if (etat.source) return `${MUET} ${PISTE.courte} ${FINIR}`;
  const [photos, retrait] = ['en-attente', 'retraits'].map((id) => !$(id).hidden);
  if (!photos && !retrait) return `${MUET} ${PISTE.longue} ${RESCANNER}`;
  const aGarder = photos && !retrait && peutGarder({ sansReponse: true });
  return `${MUET} ${PISTE.courte} ${aGarder ? GARDER : RESTER}`;
}
