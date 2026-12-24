// De la photo prise à la photo prête à retoucher : réduction, puis recherche des visages.

import { $, imagePeinte, pause } from '../commun/dom.mjs';
import { poseManuelle } from '../moteur/visages/pose.mjs';
import { trouverVisages } from '../moteur/visages/trouver.mjs';

import { etat } from './etat.mjs';
import { installer, oublierPhoto, recevoirVisages } from './retouche.mjs';
import { signaler } from './pc.mjs';
import { reduire } from './reduire.mjs';
import { surprendre } from './surprise.mjs';
import { partir } from './voyage.mjs';
import { accueillir, montrer } from './vues.mjs';

const ATTENTE_MAX = 60_000; // sur un Wi-Fi chargé, le détecteur met du temps à arriver. La photo peut partir avant.

const tropLong = async () => {
  await pause(ATTENTE_MAX);
  throw new Error('détection trop longue');
};

/** Cherche les visages. En panne, rend un visage type à placer au doigt : la photo part quand même. */
async function chercher(source) {
  const debut = performance.now();
  try {
    const poses = await Promise.race([trouverVisages(source), tropLong()]);
    const duree = Math.round(performance.now() - debut);
    signaler(`photo ${source.width}×${source.height}, ${poses.length} visage(s) en ${duree} ms`);
    return { poses, panne: false };
  } catch (error) {
    signaler(`détection en panne : ${error?.message ?? error}`);
    return { poses: [poseManuelle(source)], panne: true };
  }
}

function patienter(texte) {
  $('attente').textContent = texte;
  $('attente').hidden = false;
}

export async function ouvrirPhoto(fichier) {
  const numero = etat.numero + 1;
  oublierPhoto();
  Object.assign(etat, { numero, priseEnDirect: false });
  patienter('Un instant…');
  montrer('retouche');
  try {
    const source = await reduire(fichier);
    await surprendre();
    if (numero !== etat.numero) return; // une autre photo a été ouverte entre-temps
    installer(source);
  } catch (error) {
    signaler(`photo illisible (${fichier.type || 'type inconnu'}, ${fichier.size} octets) : ${error}`);
    accueillir("Cette image n'est pas lisible. Reprends la photo.");
    return;
  }
  // La photo est déjà visible et peut partir telle quelle : la recherche ne bloque rien.
  patienter('Je cherche les visages…');
  await imagePeinte();
  if (numero !== etat.numero) return; // déjà envoyée
  const trouvaille = await chercher(etat.source);
  if (numero !== etat.numero) return;
  $('attente').hidden = true;
  recevoirVisages(trouvaille);
  void partir();
}
