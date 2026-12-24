// Le dossier des photos disparaît en pleine soirée : renommé, jeté, ou parti avec le disque où il était.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { droitsDuProgramme } from '../lib/gardien/droits.mjs';
import { environnement } from '../lib/lancement.mjs';
import { enInsistant } from '../lib/photos/disque.mjs';
import { DossierPhotos } from '../lib/photos/dossier.mjs';
import { JPEG, Soiree, attendrePret, portLibre } from './aides.mjs';

const RACINE = path.join(import.meta.dirname, '..');
let soiree;
beforeEach(async () => {
  soiree = new Soiree();
  await soiree.demarrer();
});
afterEach(() => soiree.finir());

const chemin = (nom) => path.join(soiree.dossier, nom);
/** Sous Windows, un antivirus tient parfois un fichier du dossier : le programme insiste, l'essai aussi. */
const renommer = (avant, apres) => enInsistant(() => fs.rename(avant, apres));
const lire = async (adresse) => {
  const reponse = await fetch(`${adresse}/api/ecran/liste`);
  return { statut: reponse.status, ...(await reponse.json()) };
};

test('la photo suivante arrive quand même, et l’écran est prévenu pendant deux minutes', async ({ mock }) => {
  await soiree.envoyer();
  assert.equal((await soiree.liste()).dossierRefait, false);
  await renommer(chemin('photos'), chemin('ailleurs'));
  assert.equal((await soiree.envoyer()).status, 201);
  const { photos, dossierRefait } = await soiree.liste();
  assert.deepEqual([photos.length, dossierRefait], [1, true]);
  mock.timers.enable({ apis: ['Date'], now: soiree.application.photos.inventaire.refaitLe + 119_000 });
  assert.equal((await soiree.liste()).dossierRefait, true);
  mock.timers.setTime(Date.now() + 2000);
  assert.equal((await soiree.liste()).dossierRefait, false);
});

test('remises dans le dossier, les anciennes photos repassent à l’écran', async () => {
  for (let i = 0; i < 3; i++) await soiree.envoyer();
  await renommer(chemin('photos'), chemin('ailleurs'));
  assert.equal((await soiree.liste()).photos.length, 0);
  await fs.cp(chemin('ailleurs'), chemin('photos'), { recursive: true });
  await soiree.liste();
  assert.equal((await soiree.liste()).photos.length, 3);
});

test('celui des photos à valider se refait aussi, sans rien annoncer à l’écran', async () => {
  await soiree.regler('invites', true);
  await soiree.regler('validation', true);
  await fs.rm(chemin('attente'), { recursive: true });
  const code = soiree.application.reglages.codeInvite;
  assert.equal((await soiree.envoyer({ code })).status, 201);
  const { enAttente, dossierRefait } = await soiree.liste();
  assert.deepEqual([enAttente, dossierRefait], [1, false]);
});

test('le journal le dit une fois, et un fichier à la place du dossier reste une panne', async () => {
  const lignes = [];
  const dossier = await DossierPhotos.ouvrir(chemin('essai'), (ligne) => lignes.push(ligne));
  await fs.rmdir(chemin('essai'));
  await dossier.lister();
  await dossier.lister();
  assert.deepEqual(lignes, ['le dossier « essai » avait disparu : refait, vide']);
  await fs.rmdir(chemin('essai'));
  await fs.writeFile(chemin('essai'), JPEG);
  await assert.rejects(dossier.lister());
  assert.equal((await fs.stat(chemin('essai'))).isFile(), true, 'rien n’est effacé pour faire de la place');
});

/** Le vrai programme, avec les seuls droits que lui laisse le gardien. */
async function lancerEnferme(dossier) {
  const port = portLibre();
  const programme = spawn(process.execPath, [...droitsDuProgramme(RACINE, dossier), 'serveur.mjs'], {
    cwd: RACINE,
    stdio: 'ignore',
    env: environnement({ dossier, port }),
  });
  await attendrePret(dossier);
  return { programme, adresse: `http://localhost:${port}` };
}

test('enfermé, il refait le dossier ; si tout le disque manque, il ne refait rien et le dit', async () => {
  const dossier = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'trombine-')));
  const { programme, adresse } = await lancerEnferme(dossier);
  const fin = once(programme, 'exit');
  try {
    await fs.rmdir(path.join(dossier, 'photos'));
    const refait = await lire(adresse);
    assert.deepEqual([refait.statut, refait.dossierRefait], [200, true]);
    await renommer(dossier, `${dossier}-absent`);
    const perdu = await lire(adresse);
    assert.deepEqual([perdu.statut, perdu.photos], [500, undefined]);
    assert.match(perdu.erreur, /Erreur du programme/);
    await assert.rejects(fs.access(dossier), { code: 'ENOENT' });
    await renommer(`${dossier}-absent`, dossier);
    assert.equal((await lire(adresse)).statut, 200, 'le disque revenu, tout repart');
  } finally {
    programme.kill();
    await fin;
    for (const reste of [dossier, `${dossier}-absent`]) await fs.rm(reste, { recursive: true, force: true });
  }
});
