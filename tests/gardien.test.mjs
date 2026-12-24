// Le gardien : ce que le programme enfermé ne peut pas faire, et ce qu'on peut demander pour lui.

import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { promisify } from 'node:util';

import { lireBorne, recetteDeLaBorne } from '../lib/gardien/borne.mjs';
import { Commande } from '../lib/gardien/commande.mjs';
import { droitsDuProgramme } from '../lib/gardien/droits.mjs';
import { Services } from '../lib/gardien/services.mjs';
import { lecteurDeTunnel, recetteDuTunnel } from '../lib/gardien/tunnel.mjs';
import { Voie } from '../lib/gardien/voie.mjs';
import { environnement } from '../lib/lancement.mjs';
import { ECRAN, attendrePret, attendreReponse, jusqua, portLibre } from './aides.mjs';

const lancer = promisify(execFile);
const RACINE = path.join(import.meta.dirname, '..');
let dossier;

before(async () => {
  dossier = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'trombine-')));
});
after(() => fs.rm(dossier, { recursive: true, force: true }));

const INTRUS = `
  const fs = require('node:fs'); const { spawnSync } = require('node:child_process');
  const tenter = (action) => { try { const r = action(); if (r?.error) throw r.error; return 'permis'; } catch (e) { return e.code; } };
  const [soiree, dehors] = process.argv.slice(-2);
  console.log(JSON.stringify({
    ecrireChezSoi: tenter(() => fs.writeFileSync(soiree + '/essai.txt', 'x')),
    lireDehors: tenter(() => fs.readdirSync(dehors)),
    ecrireDehors: tenter(() => fs.writeFileSync(dehors + '/intrus.txt', 'x')),
    changerLeProgramme: tenter(() => fs.writeFileSync('serveur.mjs', 'x')),
    lancer: tenter(() => spawnSync(process.execPath, ['--version'])),
    raccourci: tenter(() => fs.symlinkSync(dehors, soiree + '/raccourci')),
  }));`;

test('enfermé, le programme n’écrit que dans la soirée, ne lit pas ailleurs et ne lance rien', async () => {
  const droits = droitsDuProgramme(RACINE, dossier);
  const { stdout } = await lancer(process.execPath, [...droits, '--eval', INTRUS, dossier, os.homedir()], {
    cwd: RACINE,
  });
  const refus = 'ERR_ACCESS_DENIED';
  assert.deepEqual(JSON.parse(stdout), {
    ecrireChezSoi: 'permis',
    lireDehors: refus,
    ecrireDehors: refus,
    changerLeProgramme: refus,
    lancer: refus,
    raccourci: refus,
  });
});

test('le tunnel n’est annoncé ouvert qu’une fois vraiment relié', () => {
  const lire = lecteurDeTunnel();
  const echec = lire('ERR Post "https://api.trycloudflare.com/tunnel": dial tcp: no such host');
  assert.deepEqual(echec, { raison: 'SansInternet' }, 'cette adresse n’est pas la sienne');
  assert.equal(lire('INF Requesting new quick Tunnel on trycloudflare.com...'), null);
  assert.equal(lire('INF |  https://un-deux-trois.trycloudflare.com   |'), null);
  assert.equal(
    lire('ERR Serve tunnel error error="i/o timeout" connIndex=0'),
    null,
    'jamais ouvert : pas coupé',
  );
  const adresse = 'un-deux-trois.trycloudflare.com';
  assert.deepEqual(lire('INF Registered tunnel connection connIndex=0'), { etat: 'ouverte', adresse });
  assert.deepEqual(lire('WRN Lost connection with the edge'), { etat: 'coupee', adresse });
  assert.deepEqual(lire('INF Registered tunnel connection connIndex=0'), { etat: 'ouverte', adresse });
});

const REFUSE = {
  lignes: ['ERR failed to request quick Tunnel status_code="429 Too Many Requests"'],
  fin: 'code 1',
};
const OUVERT = { lignes: ['INF |  https://a-b.trycloudflare.com  |', 'INF Registered tunnel connection'] };
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** Un faux programme par lancement prévu : chacun raconte ses lignes, puis s'arrête s'il a une fin, ou si on l'arrête. */
function ouvrirFausseVoie(lancements, recette = recetteDuTunnel({ outils: RACINE, port: 1 })) {
  const nouvelles = [];
  let combien = 0;
  const lancer = (_, __, { surLigne, surFin }) => {
    const { lignes = [], fin } = lancements[Math.min(combien, lancements.length - 1)];
    combien += 1;
    setImmediate(() => {
      lignes.forEach(surLigne);
      if (fin) surFin(fin);
    });
    return { arreter: () => setImmediate(surFin, 'code null') };
  };
  const rapide = { ...recette, pauses: [5, 5], patience: 20 };
  const voie = new Voie(rapide, (nouvelle) => nouvelles.push(nouvelle), lancer);
  return { nouvelles, voie, combien: () => combien };
}

const aRenonce = (nouvelles) => nouvelles.at(-1)?.etat === 'echec';

test('refusé une première fois, le tunnel réessaie, et le dit', async () => {
  const { nouvelles, voie } = ouvrirFausseVoie([REFUSE, OUVERT]);
  await jusqua(() => nouvelles.length === 2);
  assert.deepEqual(nouvelles, [
    { etat: 'attente', raison: 'Limite' },
    { etat: 'ouverte', adresse: 'a-b.trycloudflare.com' },
  ]);
  voie.arreter();
});

test('refusé à chaque fois, il finit par renoncer en disant pourquoi', async () => {
  const { nouvelles, combien } = ouvrirFausseVoie([REFUSE]);
  await jusqua(() => aRenonce(nouvelles));
  assert.equal(combien(), 3);
  assert.deepEqual(nouvelles.at(-1), { etat: 'echec', raison: 'Limite' });
});

test('une voie qui ne dit plus rien ne fait pas attendre pour toujours', async () => {
  const { nouvelles, combien } = ouvrirFausseVoie([{}]);
  await jusqua(() => aRenonce(nouvelles));
  assert.equal(combien(), 3);
  assert.deepEqual(
    nouvelles.map(({ etat }) => etat),
    ['attente', 'attente', 'echec'],
  );
});

test('fermée pendant qu’elle patiente, une voie ne se relance pas', async () => {
  const { nouvelles, voie, combien } = ouvrirFausseVoie([REFUSE, OUVERT]);
  await attendre(2);
  voie.arreter();
  await attendre(40);
  assert.equal(combien(), 1);
  assert.equal(nouvelles.filter(({ etat }) => etat === 'ouverte').length, 0);
});

test('le Wi-Fi de ce PC : impossible, on n’insiste pas ; coupé en route, il se rouvre', async () => {
  const recette = recetteDeLaBorne({ outils: RACINE, nom: 'Noel', cle: 'motdepasse' });
  if (!recette) return; // ce système n'en a pas
  const impossible = ouvrirFausseVoie([{ lignes: ['echec RadioNotAvailable'] }], recette);
  await jusqua(() => aRenonce(impossible.nouvelles));
  await attendre(50);
  assert.equal(impossible.combien(), 1);
  assert.deepEqual(impossible.nouvelles, [{ etat: 'echec', raison: 'RadioNotAvailable' }]);

  const ouverte = { lignes: ['ouverte 192.168.137.1'] };
  const coupee = { lignes: [...ouverte.lignes, 'echec Coupee'] };
  const { nouvelles, voie } = ouvrirFausseVoie([coupee, ouverte], recette);
  await jusqua(() => nouvelles.length === 3);
  assert.deepEqual(
    nouvelles.map(({ etat }) => etat),
    ['ouverte', 'attente', 'ouverte'],
  );
  voie.arreter();

  const capricieuse = ouvrirFausseVoie([coupee], recette); // retombe chaque fois, à peine ouverte
  await jusqua(() => aRenonce(capricieuse.nouvelles));
  assert.equal(capricieuse.combien(), 3);
  assert.deepEqual(capricieuse.nouvelles.at(-1), { etat: 'echec', raison: 'Coupee' });
});

test('un outil absent se signale une fois, et une seule', async () => {
  const fins = [];
  const suites = { surLigne: () => {}, surFin: (fin) => fins.push(fin) };
  const commande = new Commande('outil-qui-n-existe-pas', [], suites);
  await jusqua(() => fins.length);
  await attendre(50);
  commande.arreter();
  assert.deepEqual(fins, ['ENOENT']);
});

test('sans cloudflared sur ce PC, le tunnel renonce tout de suite', async () => {
  const nouvelles = [];
  const recette = { ...recetteDuTunnel({ outils: dossier, port: 1 }), env: { PATH: dossier } };
  const voie = new Voie(recette, (nouvelle) => nouvelles.push(nouvelle));
  await jusqua(() => aRenonce(nouvelles));
  voie.arreter();
  assert.deepEqual(nouvelles, [{ etat: 'echec', raison: 'ENOENT' }]);
});

test('la borne : une nouvelle par ligne, le reste est ignoré', () => {
  assert.deepEqual(lireBorne('ouverte 192.168.137.1'), { etat: 'ouverte', adresse: '192.168.137.1' });
  assert.deepEqual(lireBorne('echec RadioNotAvailable'), { raison: 'RadioNotAvailable', finie: true });
  assert.equal(lireBorne('arrivee 2'), null);
  assert.equal(lireBorne('ouvertement n’importe quoi'), null);
});

test('une demande hors de la liste, ou un nom de Wi-Fi suspect, ne lance rien', () => {
  const nouvelles = [];
  const services = new Services({ dossier, programme: RACINE, port: 1, dire: (n) => nouvelles.push(n) });
  services.traiter({ service: 'format', chemin: '/' });
  services.traiter(null);
  assert.deepEqual(nouvelles, []);
  services.traiter({ service: 'ouvrir-voie', voie: 'pigeon' });
  assert.deepEqual(nouvelles.splice(0), [{ voie: 'pigeon', etat: 'echec', raison: 'Impossible' }]);
  for (const [nom, cle] of [
    ['', 'motdepasse'],
    ['Noël', 'motdepasse'],
    ['Noel', 'court'],
    ['Noel', undefined],
  ]) {
    services.traiter({ service: 'ouvrir-voie', voie: 'borne', nom, cle });
  }
  assert.deepEqual(
    nouvelles.map(({ etat }) => etat),
    Array(4).fill('echec'),
  );
});

const lancerGardien = (ou, port, env = {}) =>
  spawn(process.execPath, ['gardien.mjs'], {
    cwd: RACINE,
    stdio: 'ignore',
    env: { ...environnement({ dossier: ou, port }), ...env },
  });

test('arrêté pendant qu’il allait relancer le programme, le gardien ne relance rien', async (essai) => {
  if (process.platform === 'win32') return essai.skip('les signaux n’y existent pas');
  const port = portLibre();
  const gardien = lancerGardien(path.join(dossier, 'arret'), port);
  const fin = once(gardien, 'exit');
  await attendreReponse(`http://localhost:${port}`);
  const { stdout: programme } = await lancer('pgrep', ['-P', String(gardien.pid)]);
  process.kill(Number(programme), 'SIGKILL');
  await attendre(300);
  gardien.kill('SIGTERM');
  await fin;
  await attendre(2300);
  assert.equal(await fetch(`http://localhost:${port}/sante`).catch(() => null), null);
});

test('icône cliquée deux fois au tout premier lancement : le code gardé est celui qui est affiché', async () => {
  for (let tour = 0; tour < 4; tour++) {
    const neuf = await fs.mkdtemp(path.join(dossier, 'premier-'));
    const port = portLibre();
    const lances = [1, 2].map(() => lancerGardien(neuf, port));
    const [code] = await Promise.race(lances.map((gardien) => once(gardien, 'exit')));
    assert.equal(code, 3, 'celui de trop s’en va sans rien dire');
    await attendrePret(neuf);
    const { url } = await (await fetch(`http://localhost:${port}/api/ecran/adresse`)).json();
    const garde = JSON.parse(await fs.readFile(path.join(neuf, 'reglages.json'), 'utf8'));
    assert.ok(url.includes(garde.code));
    const fins = lances.filter(({ exitCode }) => exitCode === null).map((gardien) => once(gardien, 'exit'));
    for (const gardien of lances) gardien.kill();
    await Promise.all(fins);
  }
});

test('quitté puis relancé aussitôt, le programme attend que le port se libère', async () => {
  const port = portLibre();
  const ancien = net.createServer().listen(port);
  await once(ancien, 'listening');
  const gardien = lancerGardien(path.join(dossier, 'suivant'), port);
  const fin = once(gardien, 'exit');
  try {
    await attendre(700);
    ancien.close();
    await attendreReponse(`http://localhost:${port}`);
    assert.equal(gardien.exitCode, null, 'il n’a pas cru que le programme tournait déjà');
  } finally {
    gardien.kill();
    await fin;
  }
});

test('au lancement, la voie choisie la dernière fois se rouvre toute seule', async () => {
  const soiree = path.join(dossier, 'reprise');
  await fs.mkdir(soiree);
  await fs.writeFile(path.join(soiree, 'voie.json'), '{ "voie": "borne" }');
  const port = portLibre();
  // Sans PATH, l'outil du Wi-Fi est introuvable : le gardien essaie, échoue aussitôt, et ce PC garde son réseau.
  const gardien = lancerGardien(soiree, port, { PATH: soiree });
  const fin = once(gardien, 'exit');
  try {
    const lire = () => fs.readFile(path.join(soiree, 'journal.log'), 'utf8').catch(() => '');
    await jusqua(async () => (await lire()).includes('borne : echec'));
    assert.match(await lire(), /borne : echec ENOENT/);
  } finally {
    gardien.kill();
    await fin;
  }
});

test('lancé par son gardien, le programme répond, puis s’arrête quand on le quitte', async () => {
  const port = portLibre();
  const adresse = `http://localhost:${port}`;
  const gardien = lancerGardien(dossier, port);
  const fin = once(gardien, 'exit');
  try {
    await attendreReponse(adresse);
    const { possibles } = await (await fetch(`${adresse}/api/ecran/adresse`)).json();
    assert.deepEqual(possibles, ['commun', 'borne', 'internet']);
    await fetch(`${adresse}/api/ecran/quitter`, { method: 'POST', headers: ECRAN });
    assert.deepEqual(await fin, [3, null], 'le code 3 dit à lancer.cmd de ne pas relancer');
  } finally {
    gardien.kill();
  }
});
