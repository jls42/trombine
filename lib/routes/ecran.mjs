// Ce que l'écran du PC peut demander. L'accès est déjà contrôlé : voir aiguillage.mjs.

import { repondreJSON } from '../http/reponses.mjs';
import { envoyerPhoto } from '../photos/envoyer.mjs';
import { action } from './action.mjs';
import { ROUTES_AFFICHE } from './affiche.mjs';
import { ROUTES_FIN } from './fin.mjs';
import { ROUTES_LOGO } from './logo.mjs';
import { ROUTES_REGLAGES } from './reglages.mjs';
import { ROUTES_VOIES } from './voies.mjs';

const ID = '([0-9a-f]{16})';
const ANNONCE = 2 * 60_000; // ms : le temps de lire que le dossier a été refait, et d'y remettre les photos

async function lister({ res, photos, attente, album, liaison, reglages }) {
  await album.insister(); // comme la corbeille des photos, à chaque passage
  repondreJSON(res, 200, {
    photos: (await photos.lister()).map(({ id, date, cadre }) => ({ id, date, cadre })),
    enAttente: (await attente.lister()).length,
    visites: liaison.visites,
    reseauChange: await liaison.reseauChange(),
    dossierRefait: Date.now() - photos.inventaire.refaitLe < ANNONCE,
    reglages: reglages.valeurs,
  });
}

async function retirer({ res, album, journal, parametres: [id] }) {
  if (await album.retirer(id)) journal('photo retirée depuis le PC');
  repondreJSON(res, 200, { ok: true });
}

export const ROUTES_ECRAN = [
  ['GET', /^\/ecran$/, ({ req, res, pages }) => pages.servir(req, res, 'ecran/index.html')],
  [
    'GET',
    new RegExp(`^/photos/${ID}$`),
    ({ res, photos, parametres: [id] }) => envoyerPhoto(res, photos, id),
  ],
  ['GET', /^\/api\/ecran\/liste$/, lister],
  ['DELETE', new RegExp(`^/api/ecran/photos/${ID}$`), action(retirer)],
  ...ROUTES_VOIES,
  ...ROUTES_LOGO,
  ...ROUTES_REGLAGES,
  ...ROUTES_FIN,
  ...ROUTES_AFFICHE,
];
