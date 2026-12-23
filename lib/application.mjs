// Assemble le programme : ce qu'il sait faire, et ce que chaque demande peut utiliser.

import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { aiguiller } from './aiguillage.mjs';
import { repondreErreur } from './http/erreurs.mjs';
import { Fichiers } from './http/fichiers.mjs';
import { Liaison } from './liaison.mjs';
import { Affluence } from './photos/affluence.mjs';
import { Affiches } from './photos/affiches.mjs';
import { Album } from './photos/album.mjs';
import { DossierPhotos } from './photos/dossier.mjs';
import { Reception } from './photos/reception.mjs';
import { Logo } from './reglages/logo.mjs';
import { Reglages } from './reglages/reglages.mjs';
import { ouvrirCatalogue } from './themes/catalogue.mjs';
import { Memoire } from './voies/memoire.mjs';
import { Voies } from './voies/voies.mjs';

const PROGRAMME = fileURLToPath(new URL('..', import.meta.url));
const PUBLIC = path.join(PROGRAMME, 'public');
export const THEMES = path.join(PROGRAMME, 'themes');

const GROS_FICHIERS = [
  'vendor/mediapipe/wasm/vision_wasm_internal.wasm',
  'vendor/mediapipe/wasm/vision_wasm_internal.js',
  'vendor/mediapipe/vision_bundle.mjs',
];

/** Tout ce qui se garde dans le dossier de la soirée. */
async function ouvrirRangements(dossier, journal) {
  const photos = await DossierPhotos.ouvrir(path.join(dossier, 'photos'), journal);
  const attente = await DossierPhotos.ouvrir(path.join(dossier, 'attente'), journal); // à valider
  const affiches = new Affiches(photos.chemin, journal); // dans le dossier des photos, hors du diaporama
  const album = new Album({ ecran: photos, attente, affiches });
  return { photos, attente, album, reglages: await Reglages.ouvrir(dossier), logo: new Logo(dossier) };
}

/** Les pages servies, et ce que les téléphones peuvent proposer. */
const ouvrirVitrines = async (journal) => ({
  pages: new Fichiers(PUBLIC, (relatif) => relatif.startsWith('vendor/')),
  themesPublics: new Fichiers(THEMES),
  catalogue: await ouvrirCatalogue(THEMES, journal),
});

/** Par où les téléphones entrent, et ce qui leur arrive ensuite. */
async function ouvrirAccueil({ dossier, gardien, journal, reseau }, { reglages, album }) {
  const ports = { http: null, https: null };
  const voies = new Voies({ gardien, memoire: await Memoire.ouvrir(dossier), journal, reseau });
  return {
    ports,
    voies,
    liaison: new Liaison({ ports, reglages, voies }),
    affluence: new Affluence(),
    reception: new Reception({ journal, album }),
  };
}

const SEUL = { journal: console.log, quitter: () => {}, gardien: null };

/**
 * @param {object} demande
 * @param {string} demande.dossier où ranger photos et réglages
 * @param {(message: string) => void} [demande.journal]
 * @param {() => void} [demande.quitter] arrête le programme, à la demande de l'écran
 * @param {{demander: (demande: object) => void} | null} [demande.gardien] voir gardien.mjs
 * @param {string} [demande.cle] exigée pour l'écran et les photos : voir acces.mjs
 * @param {{ouvert: boolean, autre: string}} [demande.reseau] le pare-feu laisse-t-il entrer les téléphones ?
 */
export async function creerApplication(demande) {
  const options = { ...SEUL, ...demande };
  const { dossier, journal, quitter, gardien, cle } = options;
  const rangements = await ouvrirRangements(dossier, journal);
  const vitrines = await ouvrirVitrines(journal);
  const accueil = await ouvrirAccueil(options, rangements);
  const outils = { ...rangements, ...vitrines, ...accueil, journal, quitter, gardien, cle };
  const traiter = (req, res) =>
    aiguiller({ ...outils, req, res }).catch((error) => repondreErreur(req, res, error, journal));
  return { ...outils, traiter, comprimer: () => vitrines.pages.comprimer(GROS_FICHIERS) };
}
