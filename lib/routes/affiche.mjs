// L'affiche de la soirée, faite par l'écran du PC. Elle dit quelles photos elle montre : si l'une a été retirée pendant
// qu'elle se faisait, elle n'est pas gardée, sinon « Retirer » n'effacerait pas vraiment.

import { lireCorps } from '../http/corps.mjs';
import { Refus } from '../http/erreurs.mjs';
import { repondreJSON } from '../http/reponses.mjs';
import { jpegComplet } from '../photos/format.mjs';
import { PHOTOS_PAR_AFFICHE } from '../../public/ecran/affiche/disposition.mjs';
import { action } from './action.mjs';

const AFFICHE_MAX = 40 * 1024 * 1024;
const ID = /^[0-9a-f]{16}$/;

function photosMontrees(req) {
  const ids = new URL(req.url, 'http://pc').searchParams.get('photos')?.split(',') ?? [];
  const lisible = ids.length > 0 && ids.length <= PHOTOS_PAR_AFFICHE && ids.every((id) => ID.test(id));
  if (!lisible) throw new Refus(400, 'Demande illisible.');
  return ids;
}

async function enregistrer({ req, res, album, journal }) {
  const ids = photosMontrees(req);
  const image = await lireCorps(req, AFFICHE_MAX);
  if (!jpegComplet(image)) throw new Refus(415, 'Ce n’est pas un JPEG complet.');
  const nom = await album.enregistrerAffiche(image, ids);
  if (nom) journal('affiche de la soirée enregistrée');
  repondreJSON(res, nom ? 200 : 409, { ok: Boolean(nom) });
}

export const ROUTES_AFFICHE = [['POST', /^\/api\/ecran\/affiche$/, action(enregistrer)]];
