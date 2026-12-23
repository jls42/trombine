// Le code des invités est au mur : ce qu'un plaisantin peut en faire, et ce que le PC en dit.

import assert from 'node:assert/strict';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { creerJournal } from '../lib/demarrage.mjs';
import { dimensionsDuJpeg } from '../lib/photos/dimensions.mjs';
import { JPEG, Soiree, jpeg, nouvelleCle } from './aides.mjs';

let soiree;

beforeEach(async () => {
  soiree = new Soiree();
  await soiree.demarrer();
  await soiree.regler('invites', true);
  await soiree.regler('validation', true);
});
afterEach(() => soiree.finir());

/** Un envoi commencé, et jamais terminé. */
async function commencer(code) {
  const demande = http.request({
    port: soiree.port,
    path: `/api/t/${code}/photos`,
    method: 'POST',
    headers: { 'content-type': 'image/jpeg', 'content-length': 500_000, 'x-envoi': nouvelleCle() },
  });
  demande.on('error', () => {});
  await once(demande, 'socket');
  demande.write(JPEG);
  return demande;
}

test('les dimensions se lisent dans l’en-tête, où qu’elles soient', async () => {
  assert.deepEqual(dimensionsDuJpeg(jpeg(1600, 1066)), { largeur: 1600, hauteur: 1066 });
  const groupe = await fs.readFile(path.join(import.meta.dirname, 'photos', 'groupe.jpg'));
  const { largeur, hauteur } = dimensionsDuJpeg(groupe);
  assert.ok(largeur > hauteur && hauteur > 500);
  assert.equal(dimensionsDuJpeg(Buffer.from('ffd8ffe0', 'hex')), null);
});

test('une image ambiguë est refusée : un navigateur la lirait peut-être autrement', () => {
  const bon = jpeg(800, 600);
  const cadre = bon.indexOf(Buffer.from('ffc0', 'hex'));
  const avec = (ajout, ou = cadre) =>
    Buffer.concat([bon.subarray(0, ou), Buffer.from(ajout, 'hex'), bon.subarray(ou)]);
  assert.deepEqual(dimensionsDuJpeg(avec('ffff')), { largeur: 800, hauteur: 600 }, 'remplissage permis');
  const immense = 'ffc0000b083a983a9801011100';
  assert.equal(dimensionsDuJpeg(avec(immense)), null, 'deux annonces de taille');
  assert.equal(dimensionsDuJpeg(avec(`ff${immense}`)), null, 'la même, cachée derrière un remplissage');
  for (const intrus of ['ff00', 'ffd8', 'ffd9', 'ffd0', 'ffe00001', '00']) {
    assert.equal(dimensionsDuJpeg(avec(intrus)), null, intrus);
  }
  assert.equal(dimensionsDuJpeg(bon.subarray(0, cadre)), null, 'coupée avant la taille');
});

test('une petite image qui se prétend immense est refusée', async () => {
  assert.equal((await soiree.envoyer({ corps: jpeg(15_000, 15_000) })).status, 400);
  assert.equal((await soiree.envoyer({ corps: jpeg(4000, 3000) })).status, 201);
});

test('des envois jamais finis n’empêchent pas le téléphone principal d’envoyer', async () => {
  const { code, codeInvite } = soiree.application.reglages;
  const suspendus = await Promise.all(Array.from({ length: 16 }, () => commencer(codeInvite)));
  await new Promise((ok) => setTimeout(ok, 150));
  const invite = await soiree.envoyer({ code: codeInvite });
  assert.equal(invite.status, 503, 'un invité de plus attend son tour');
  assert.match((await invite.json()).erreur, /dans un instant/);
  assert.equal((await soiree.envoyer({ code })).status, 201);
  for (const demande of suspendus) demande.destroy();
  await new Promise((ok) => setTimeout(ok, 150));
  assert.equal((await soiree.envoyer({ code: codeInvite })).status, 201, 'les places sont rendues');
});

test('au-delà de deux cents photos à valider, les suivantes attendent sur le téléphone', async () => {
  const { attente, reglages } = soiree.application;
  for (let i = 0; i < 200; i++) await attente.ajouter(JPEG, { cle: nouvelleCle(), cadre: null });
  const reponse = await soiree.envoyer({ code: reglages.codeInvite });
  assert.equal(reponse.status, 503);
  assert.equal((await soiree.envoyer()).status, 201, 'le téléphone principal n’est pas concerné');
});

test('le journal, où écrivent aussi les téléphones, s’arrête avant de remplir le disque', async () => {
  const journal = creerJournal(soiree.dossier, { muet: true, maximum: 1000 });
  for (let i = 0; i < 100; i++) journal('un message de téléphone');
  const { size } = await fs.stat(path.join(soiree.dossier, 'journal.log'));
  assert.ok(size > 800 && size < 1100, `${size} octets`);
});
