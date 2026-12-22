// Ce qu'un téléphone peut demander, une fois son code vérifié : voir aiguillage.mjs.

import { lireCorps } from '../http/corps.mjs';
import { repondreJSON } from '../http/reponses.mjs';
import { Affluence } from '../photos/affluence.mjs';
import { refusPour } from '../roles.mjs';
import { empreinte, proposer } from '../themes/offre.mjs';
import { montrerLogo } from './logo.mjs';
import { ROUTES_VALIDATION } from './validation.mjs';

const MESSAGE_MAX = 4096;

function ouvrirPage({ req, res, pages, role, liaison }) {
  if (role === 'principal') liaison.visites += 1;
  return pages.servir(req, res, 'telephone/index.html');
}

/** Ce que ce téléphone a le droit de faire : la page s'y adapte. */
async function donnerEtat({ res, role, ports, reglages, attente, cle }) {
  const { fete, galerieInvites, souvenir, message, logo } = reglages.valeurs;
  const principal = role === 'principal';
  repondreJSON(res, 200, {
    role,
    appli: Boolean(cle), // le programme tourne dans l'appli Android
    // L'avertissement de sécurité de Chrome inquiéterait un invité que personne n'accompagne.
    direct: principal ? ports.https : null,
    galerie: principal || galerieInvites,
    souvenir,
    fete,
    marque: { message, logo },
    offre: empreinte(reglages.valeurs),
    aValider: principal ? (await attente.lister()).length : 0,
  });
}

async function noterMessage({ req, res, journal }) {
  // Sans caractère de contrôle : un message ne peut pas imiter une autre ligne du journal.
  const texte = (await lireCorps(req, MESSAGE_MAX)).toString('utf8').replace(/\p{C}/gu, ' ');
  journal(`téléphone : ${texte}`);
  repondreJSON(res, 200, { ok: true });
}

async function recevoirPhoto({ req, res, code, role, affluence, reception, reglages, photos, attente }) {
  const enAttente = role === 'invite' && reglages.valeurs.validation;
  Affluence.verifierLaPlace(role, {
    photos: (await photos.lister()).length,
    attente: enAttente ? (await attente.lister()).length : 0,
  });
  const refuser = () => refusPour(reglages.role(code));
  const id = await affluence.pendant(role, () =>
    reception.recevoir(req, enAttente ? attente : photos, refuser),
  );
  repondreJSON(res, 201, { id, enAttente });
}

/** La clé ne se devine pas : seul le téléphone qui a envoyé une photo peut la retirer. */
async function retirer({ res, reception, journal, parametres: [cle] }) {
  if (await reception.annuler(cle)) journal('photo retirée depuis un téléphone');
  repondreJSON(res, 200, { ok: true });
}

/** Pages ouvertes par un QR code : /t/<code>/… */
export const PAGES_TELEPHONE = [
  ['GET', /^\/$/, ouvrirPage],
  ['GET', /^\/diagnostic$/, ({ req, res, pages }) => pages.servir(req, res, 'diagnostic/index.html')],
];

/** Demandes de ces pages : /api/t/<code>/… */
export const ROUTES_TELEPHONE = [
  ['GET', /^\/etat$/, donnerEtat],
  [
    'GET',
    /^\/themes$/,
    ({ res, catalogue, reglages }) => repondreJSON(res, 200, proposer(catalogue, reglages.valeurs)),
  ],
  ['GET', /^\/logo$/, montrerLogo],
  ['POST', /^\/journal$/, noterMessage],
  ['POST', /^\/photos$/, recevoirPhoto],
  ['DELETE', /^\/envois\/([0-9a-f]{24})$/, retirer],
  ...ROUTES_VALIDATION,
];
