// Ce que l'appli Android ajoute : toutes les applis d'un téléphone peuvent joindre « localhost », une clé écarte les autres.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { ECRAN, Soiree } from './aides.mjs';

const CLE = 'une-cle-de-lancement';
const PROTEGES = ['/ecran', '/api/ecran/liste', '/api/ecran/adresse'];

let soiree;
before(async () => {
  soiree = new Soiree();
  soiree.cle = CLE;
  await soiree.demarrer();
});
after(() => soiree.finir());

const avec = (cookie) => ({ headers: { ...ECRAN, cookie } });

test('une autre appli du téléphone ne voit ni l’écran, ni la liste, ni les photos', async () => {
  const { id } = await (await soiree.envoyer()).json();
  for (const chemin of [...PROTEGES, `/photos/${id}`]) {
    assert.equal((await soiree.pc(chemin)).status, 403, chemin);
    for (const cookie of ['cle=', 'cle=une-autre', `autre=${CLE}`, `xcle=${CLE}`])
      assert.equal((await soiree.pc(chemin, avec(cookie))).status, 403, `${chemin} ${cookie}`);
  }
  assert.equal((await soiree.pc('/api/ecran/quitter', { method: 'POST', headers: ECRAN })).status, 403);
});

test('l’appli, elle, présente sa clé et voit tout', async () => {
  const { id } = await (await soiree.envoyer()).json();
  for (const chemin of [...PROTEGES, `/photos/${id}`]) {
    assert.equal((await soiree.pc(chemin, avec(`autre=1; cle=${CLE}`))).status, 200, chemin);
  }
});

test('la clé ne suffit pas à un autre appareil', async () => {
  assert.equal((await soiree.ailleurs('/ecran', avec(`cle=${CLE}`))).status, 403);
});
