// Charge le modèle qui trouve les visages. Tout vient du PC : rien n'est téléchargé d'Internet.

const MOTEUR = '/vendor/mediapipe';
const MODELE = '/vendor/modeles/visages.tflite';

/** Bas exprès : chaque candidat est relu en gros plan (voir confirmer.mjs). */
const SEUIL_CANDIDAT = 0.3;

let chargement = null;
let avance = null; // les mêmes fichiers, déjà en route : les attendre évite de les demander deux fois

async function charger() {
  await avance;
  const { FilesetResolver, FaceDetector } = await import('../../vendor/mediapipe/vision_bundle.mjs');
  const fichiers = await FilesetResolver.forVisionTasks(`${MOTEUR}/wasm`);
  return FaceDetector.createFromOptions(fichiers, {
    baseOptions: { modelAssetPath: MODELE, delegate: 'CPU' },
    runningMode: 'IMAGE',
    minDetectionConfidence: SEUIL_CANDIDAT,
  });
}

/** Une seule fois pour toute la page. Un échec n'est pas retenu : on pourra réessayer. */
export function chargerDetecteur() {
  chargement ??= charger().catch((error) => {
    chargement = null;
    throw error;
  });
  return chargement;
}

/** Rend sa mémoire au téléphone. Le modèle, resté en cache, revient à la photo suivante. */
export function fermerDetecteur() {
  chargement?.then(
    (detecteur) => detecteur.close(),
    () => null,
  );
  chargement = null;
}

/** Met les gros fichiers en cache pendant que la personne cadre, sans occuper la mémoire. */
export async function prechauffer() {
  if (chargement) {
    await chargement.catch(() => null); // la suite, bien plus lourde, ne doit pas lui prendre le Wi-Fi
    return;
  }
  avance ??= mettreEnCache();
  await avance;
  avance = null;
}

async function mettreEnCache() {
  const fichiers = ['vision_bundle.mjs', 'wasm/vision_wasm_internal.js', 'wasm/vision_wasm_internal.wasm'];
  const adresses = [...fichiers.map((fichier) => `${MOTEUR}/${fichier}`), MODELE];
  const charger = async (adresse) => (await fetch(adresse)).arrayBuffer();
  await Promise.all(adresses.map((adresse) => charger(adresse).catch(() => null)));
}
