// Les pièges d'écriture des scripts Windows, vérifiables sans Windows.

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('..', import.meta.url));
/** Lu par « irm » depuis GitHub : ni accent, ni marque UTF-8. */
const EN_LIGNE = path.join('windows', 'installer.ps1');

async function scripts(extension) {
  const dossiers = ['windows', 'outils', 'borne'].map(async (dossier) =>
    (await fs.readdir(path.join(RACINE, dossier))).map((nom) => path.join(dossier, nom)),
  );
  const noms = (await Promise.all(dossiers)).flat().filter((nom) => nom.endsWith(extension));
  assert.ok(noms.length > 0);
  return Promise.all(
    noms.map(async (nom) => ({ nom, texte: await fs.readFile(path.join(RACINE, nom), 'utf8') })),
  );
}

test('PowerShell : pas d’apostrophe ni de guillemet typographique, il les prend pour de vrais', async () => {
  for (const { nom, texte } of await scripts('.ps1')) {
    const ligne = texte.split('\n').findIndex((l) => /[‘’‚‛“”„]/.test(l)) + 1;
    assert.equal(ligne, 0, `${nom}:${ligne}`);
  }
});

test('PowerShell 5.1 ne lit les accents que si le fichier commence par une marque UTF-8', async () => {
  const locaux = (await scripts('.ps1')).filter(({ nom }) => nom !== EN_LIGNE);
  for (const { nom, texte } of locaux) assert.equal(texte.codePointAt(0), 0xfeff, nom);
});

test('les fichiers .cmd sont en ASCII : leur jeu de caractères dépend du PC', async () => {
  for (const { nom, texte } of await scripts('.cmd')) assert.match(texte, /^[\x00-\x7f]*$/, nom); // eslint-disable-line no-control-regex
});

test('l’installation en une ligne est en ASCII, et prend la dernière version publiée', async () => {
  const { texte } = (await scripts('.ps1')).find(({ nom }) => nom === EN_LIGNE);
  assert.match(texte, /^[\x00-\x7f]*$/); // eslint-disable-line no-control-regex
  assert.match(texte, /releases\/latest\/download/);
});

test('rien dans le programme ne s’appelle « essai » : la machine d’essai le refuse, un antivirus s’en méfierait', async () => {
  const fichiers = await Promise.all(
    ['lib', 'public', 'themes'].map((dossier) => fs.readdir(path.join(RACINE, dossier), { recursive: true })),
  );
  assert.deepEqual(
    fichiers.flat().filter((nom) => path.basename(nom).toLowerCase().startsWith('essai')),
    [],
  );
});
