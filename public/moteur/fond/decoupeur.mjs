// Charge le modèle qui sépare les personnes du reste de la photo. Il vient du PC : rien ne sort de la salle.

import { telecharger } from '../../commun/telecharger.mjs';

const MOTEUR = '/vendor/mediapipe';
const MODELE = '/vendor/modeles/personnes.tflite';

let chargement = null;

async function charger(suivre) {
  const { FilesetResolver, ImageSegmenter } = await import('../../vendor/mediapipe/vision_bundle.mjs');
  const fichiers = await FilesetResolver.forVisionTasks(`${MOTEUR}/wasm`);
  return ImageSegmenter.createFromOptions(fichiers, {
    baseOptions: { modelAssetBuffer: await telecharger(MODELE, suivre), delegate: 'CPU' },
    runningMode: 'IMAGE',
    outputConfidenceMasks: true,
    outputCategoryMask: false,
  });
}

/**
 * Une seule fois pour toute la page. Un échec n'est pas retenu : on pourra réessayer.
 * @param {(part: number) => void} [suivre] où en est le modèle, de 0 à 1 : c'est le plus gros fichier de tous
 */
export function chargerDecoupeur(suivre = () => {}) {
  chargement ??= charger(suivre).catch((error) => {
    chargement = null;
    throw error;
  });
  return chargement;
}

/** Rend sa mémoire au téléphone. Le modèle, resté en cache, revient à la photo suivante. */
export function fermerDecoupeur() {
  chargement?.then(
    (decoupeur) => decoupeur.close(),
    () => null,
  );
  chargement = null;
}

/**
 * Met le modèle en cache pendant que la personne cadre, sans occuper la mémoire. Une photo déjà prise l'a peut-être demandé : on
 * l'attend alors, sinon les autres thèmes lui prendraient le Wi-Fi.
 */
export const prechaufferDecoupeur = () =>
  (chargement ?? telecharger(MODELE)).then(
    () => null, // les octets sont en cache : inutile de les garder
    () => null,
  );
