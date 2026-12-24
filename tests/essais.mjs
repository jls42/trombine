// Rejoue tous les parcours dans un vrai Chrome, l'un après l'autre. Les captures restent dans le dossier
// de sortie, pour les regarder.
//
//   npm run essais [-- <dossier de photos> <dossier de sortie>]
//
// Le dossier de photos contient au moins « groupe.jpg ». Celles de tests/photos montrent des personnes
// inventées.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const ICI = import.meta.dirname;
const [photos = path.join(ICI, 'photos'), sortie = path.join(os.tmpdir(), 'trombine-essais')] =
  process.argv.slice(2);
const groupe = path.join(photos, 'groupe.jpg');
await fs.mkdir(sortie, { recursive: true });

/** Une fausse caméra pour Chrome : la même image, répétée, au format MJPEG. */
async function fausseCamera() {
  const camera = path.join(sortie, 'camera.mjpeg');
  await fs.writeFile(camera, Buffer.concat(Array(30).fill(await fs.readFile(groupe))));
  return camera;
}

const dans = (nom) => path.join(sortie, nom);

/** Chaque essai, et ce qu'on lui donne. */
const ESSAIS = [
  ['essai-navigateur', photos, dans('navigateur')],
  ['essai-gestes', groupe, dans('gestes')],
  ['essai-choix', groupe, dans('choix')],
  ['essai-fond', groupe, dans('fond')],
  ['essai-tailles', groupe, dans('tailles')],
  ['essai-direct', await fausseCamera(), dans('direct')],
  ['essai-invites', groupe, dans('invites')],
  ['essai-wifi-lent', groupe, dans('wifi-lent')],
  ['essai-ecran', photos, dans('ecran')],
  ['essai-tele', groupe, dans('tele')],
  ['essai-minuit', groupe, dans('minuit')],
  ['essai-rappel', dans('rappel')],
  ['essai-affiche', photos, dans('affiche')],
  ['essai-appli', groupe, dans('appli')],
  ['essai-appli-minuit', dans('appli-minuit')],
  ['essai-memoire', photos, dans('memoire')],
  ['essai-accueil', dans('accueil')],
  ['essai-voies', dans('voies')],
  ['essai-accord', dans('accord')],
  ['essai-chargement', dans('chargement')],
  ['essai-avance', groupe, dans('avance')],
  ['essai-pannes-telephone', groupe, dans('pannes-telephone')],
  ['essai-maladresses', groupe, dans('maladresses')],
  ['essai-pannes-ecran', groupe, dans('pannes-ecran')],
  // Au hasard : chaque exécution joue une autre soirée.
  ['essai-comptes', dans('comptes'), '80', String(Date.now() % 100_000), 'principal'],
  ['essai-comptes', dans('comptes'), '80', String(Date.now() % 100_000), 'invite'],
];

const rates = [];
for (const [nom, ...donnees] of ESSAIS) {
  console.log(`\n=== ${nom}`);
  const { status } = spawnSync(process.execPath, [path.join(ICI, `${nom}.mjs`), ...donnees], {
    stdio: 'inherit',
  });
  if (status !== 0) rates.push(nom);
}
console.log(rates.length === 0 ? `\nTout est bon. Captures : ${sortie}` : `\nEn échec : ${rates.join(', ')}`);
process.exitCode = rates.length;
