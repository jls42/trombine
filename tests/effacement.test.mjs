// Retirer ou effacer une photo : c'est une promesse faite aux personnes photographiées.

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { ECRAN, JPEG, Soiree, nouvelleCle } from './aides.mjs';

let soiree;
beforeEach(async () => {
  soiree = new Soiree();
  await soiree.demarrer();
  await soiree.regler('invites', true);
  await soiree.regler('validation', true);
});
afterEach(() => soiree.finir());

const contenu = async () =>
  (await Promise.all(['photos', 'attente'].map((d) => fs.readdir(path.join(soiree.dossier, d))))).flat();
/** Un invité envoie une photo. @returns ce que l'accord et le retrait désignent */
async function photoInvitee() {
  const cle = nouvelleCle();
  const { id } = await (await soiree.envoyer({ cle, code: soiree.application.reglages.codeInvite })).json();
  return { id, cle };
}
const accepter = (id) =>
  soiree.ailleurs(`/api/t/${soiree.application.reglages.code}/attente/${id}`, { method: 'POST' });
const retirer = (cle) => soiree.retirer(cle, soiree.application.reglages.codeInvite);
const toutEffacer = async () =>
  (await soiree.pc('/api/ecran/tout-effacer', { method: 'POST', headers: ECRAN })).json();

test('à peine acceptée, la photo d’un invité est à l’écran et peut être retirée', async () => {
  await accepter((await photoInvitee()).id);
  assert.equal((await soiree.liste()).photos.length, 1, 'visible dès le premier passage');

  const { id, cle } = await photoInvitee();
  await accepter(id);
  assert.equal((await retirer(cle)).status, 200);
  assert.equal((await contenu()).length, 1);
});

test('retirée pendant qu’on l’accepte, la photo disparaît quand même', async () => {
  for (let essai = 0; essai < 20; essai++) {
    const { id, cle } = await photoInvitee();
    await Promise.all([accepter(id), retirer(cle), soiree.liste()]);
    assert.deepEqual(await contenu(), [], `essai ${essai}`);
  }
});

test('retirée avant, pendant ou après son arrivée, la photo n’est jamais sur le PC', async () => {
  for (let essai = 0; essai < 20; essai++) {
    const cle = nouvelleCle();
    await Promise.all([soiree.envoyer({ cle }), retirer(cle), soiree.liste()]);
    assert.deepEqual(await contenu(), [], `pendant, essai ${essai}`);
    assert.equal((await soiree.envoyer({ cle })).status, 410, 'un renvoi en retard est refusé');
  }
  const tot = nouvelleCle();
  await retirer(tot);
  assert.equal((await soiree.envoyer({ cle: tot })).status, 410);
  assert.deepEqual(await contenu(), []);
});

test('après un redémarrage, la clé retrouve la photo : ni double, ni photo impossible à retirer', async () => {
  const cle = nouvelleCle();
  const { id } = await (await soiree.envoyer({ cle, entetes: { 'x-cadre': '0.5,0.4,0.2' } })).json();
  await soiree.arreter();
  await soiree.demarrer();
  assert.equal((await (await soiree.envoyer({ cle })).json()).id, id, 'renvoyée, elle n’est pas en double');
  assert.equal((await contenu()).length, 1);
  await retirer(cle);
  assert.deepEqual(await contenu(), []);
});

test('accès des invités fermé : ils ne peuvent plus envoyer, mais toujours retirer', async () => {
  const { cle } = await photoInvitee();
  await soiree.regler('invites', false);
  const refus = await soiree.envoyer({ code: soiree.application.reglages.codeInvite });
  assert.equal(refus.status, 403);
  assert.equal((await refus.json()).perime, undefined, 'la soirée n’est pas effacée pour autant');
  assert.equal((await retirer(cle)).status, 200);
  assert.deepEqual(await contenu(), []);
  await soiree.application.reglages.changerCodes();
  const perime = await soiree.ailleurs('/api/t/ABCDEFGHJK/etat');
  assert.equal((await perime.json()).perime, true);
});

test('les photos d’invités jamais validées s’effacent sans toucher aux autres', async () => {
  await photoInvitee();
  await photoInvitee();
  await soiree.envoyer();
  await soiree.pc('/api/ecran/effacer-attente', { method: 'POST', headers: ECRAN });
  const { photos, enAttente } = await soiree.liste();
  assert.deepEqual([photos.length, enAttente], [1, 0]);
});

test('« Tout effacer » emporte aussi ce que l’écran ne montre pas', async () => {
  await photoInvitee();
  const photos = path.join(soiree.dossier, 'photos');
  await fs.writeFile(path.join(photos, 'format-inconnu.heic'), 'photo d’un autre format');
  await soiree.liste();
  await soiree.liste();
  await fs.writeFile(path.join(photos, 'a-peine-copiee.jpg'), JPEG);
  assert.deepEqual(await toutEffacer(), { ok: true, restantes: 0 });
  assert.deepEqual(await contenu(), []);
});

test('« Tout effacer » ne prétend pas avoir tout effacé s’il reste un dossier', async () => {
  await fs.mkdir(path.join(soiree.dossier, 'photos', 'copie du téléphone'));
  assert.deepEqual(await toutEffacer(), { ok: false, restantes: 1 });
});
