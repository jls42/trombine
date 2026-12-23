import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { ECRAN, JPEG, Soiree } from './aides.mjs';

let soiree;
beforeEach(async () => {
  soiree = new Soiree();
  await soiree.demarrer();
});
afterEach(() => soiree.finir());

const codes = () => soiree.application.reglages;
const commeInvite = (suite, options) => soiree.ailleurs(`/api/t/${codes().codeInvite}${suite}`, options);
const commePrincipal = (suite, options) => soiree.ailleurs(`/api/t/${codes().code}${suite}`, options);

test('sans le réglage, le code des invités ne vaut rien', async () => {
  assert.equal((await commeInvite('/etat')).status, 403);
  assert.equal((await soiree.envoyer({ code: codes().codeInvite })).status, 403);
});

test('la photo d’un invité attend l’accord du téléphone principal', async () => {
  await soiree.regler('invites', true);
  await soiree.regler('validation', true);
  const { id, enAttente } = await (await soiree.envoyer({ code: codes().codeInvite })).json();
  assert.equal(enAttente, true);
  let { photos, enAttente: nombre } = await soiree.liste();
  assert.equal(photos.length, 0, 'rien à l’écran avant l’accord');
  assert.equal(nombre, 1);
  assert.equal((await soiree.pc(`/photos/${id}`)).status, 404);

  const image = await commePrincipal(`/attente/${id}`);
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), JPEG);
  assert.equal((await commePrincipal(`/attente/${id}`, { method: 'POST' })).status, 200);
  await soiree.liste();
  ({ photos, enAttente: nombre } = await soiree.liste());
  assert.equal(photos.length, 1);
  assert.equal(nombre, 0);
});

test('refuser la photo d’un invité l’efface vraiment', async () => {
  await soiree.regler('invites', true);
  await soiree.regler('validation', true);
  const { id } = await (await soiree.envoyer({ code: codes().codeInvite })).json();
  await commePrincipal(`/attente/${id}`, { method: 'DELETE' });
  assert.deepEqual(await fs.readdir(path.join(soiree.dossier, 'attente')), []);
  assert.deepEqual(await fs.readdir(path.join(soiree.dossier, 'photos')), []);
});

test('un invité ne voit pas les photos en attente et ne peut pas les valider', async () => {
  await soiree.regler('invites', true);
  await soiree.regler('validation', true);
  const { id } = await (await soiree.envoyer({ code: codes().codeInvite })).json();
  assert.equal((await commeInvite('/attente')).status, 403);
  assert.equal((await commeInvite(`/attente/${id}`)).status, 403);
  assert.equal((await commeInvite(`/attente/${id}`, { method: 'POST' })).status, 403);
});

test('sans rien régler de plus, la photo d’un invité passe tout de suite à l’écran', async () => {
  await soiree.regler('invites', true);
  const { enAttente } = await (await soiree.envoyer({ code: codes().codeInvite })).json();
  assert.equal(enAttente, false);
  assert.equal((await soiree.liste()).photos.length, 1);
});

test('chaque téléphone sait ce qu’il a le droit de faire', async () => {
  await soiree.regler('invites', true);
  const invite = await (await commeInvite('/etat')).json();
  assert.deepEqual([invite.role, invite.galerie, invite.souvenir], ['invite', false, false]);
  await soiree.regler('galerieInvites', true);
  await soiree.regler('souvenir', true);
  const apres = await (await commeInvite('/etat')).json();
  assert.deepEqual([apres.galerie, apres.souvenir], [true, true]);
  assert.equal((await (await commePrincipal('/etat')).json()).role, 'principal');
});

test('les réglages refusent l’inconnu et le farfelu, et survivent à un redémarrage', async () => {
  for (const [cle, valeur] of [
    ['inconnu', true],
    ['invites', 'oui'],
    ['affichage', 'plafond'],
    ['wifiNom', 'x'.repeat(33)],
    ['__proto__', {}],
  ]) {
    assert.equal((await soiree.regler(cle, valeur)).status, 400, cle);
  }
  await soiree.regler('affichage', 'mur');
  await soiree.arreter();
  await soiree.demarrer();
  assert.equal((await soiree.liste()).reglages.affichage, 'mur');
});

test('réglages : écrits d’un coup, même changés coup sur coup, sans reste sur le disque', async () => {
  await Promise.all(['une', 'mur', 'sapin', 'globe'].map((valeur) => soiree.regler('affichage', valeur)));
  const fichiers = (await fs.readdir(soiree.dossier)).filter((nom) => nom.startsWith('reglages'));
  assert.deepEqual(fichiers, ['reglages.json']);
  const lu = JSON.parse(await fs.readFile(path.join(soiree.dossier, 'reglages.json'), 'utf8'));
  assert.equal(lu.valeurs.affichage, soiree.application.reglages.valeurs.affichage);
});

test('un invité ne se voit pas proposer la page sécurisée et son avertissement', async () => {
  await soiree.regler('invites', true);
  soiree.application.ports.https = 8421;
  assert.equal((await (await commeInvite('/etat')).json()).direct, null);
  assert.equal((await (await commePrincipal('/etat')).json()).direct, 8421);
});

test('les réglages ne se changent que depuis le PC', async () => {
  const options = { method: 'POST', body: JSON.stringify({ cle: 'invites', valeur: true }) };
  assert.equal((await soiree.ailleurs('/api/ecran/reglages', { ...options, headers: ECRAN })).status, 403);
  assert.equal((await soiree.pc('/api/ecran/reglages', options)).status, 403, 'sans l’en-tête maison');
});

test('une photo encore en route pendant « Tout effacer » ne lui survit pas', async () => {
  const { reglages, photos } = soiree.application;
  const ajouter = photos.ajouter.bind(photos);
  photos.ajouter = async (...args) => {
    const id = await ajouter(...args);
    await reglages.changerCodes(); // « Tout effacer » passe pendant l'enregistrement
    return id;
  };
  assert.equal((await soiree.envoyer()).status, 403);
  assert.deepEqual(await fs.readdir(path.join(soiree.dossier, 'photos')), []);
});
