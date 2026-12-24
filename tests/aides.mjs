// Lance l'application dans un dossier jetable, et parle-lui comme le PC ou comme un autre appareil.

import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

import { creerApplication } from '../lib/application.mjs';
import { adressesPossibles } from '../lib/reseau.mjs';

/** Un JPEG de cette taille, réduit à son en-tête, et gonflé par un commentaire pour dépasser la taille minimale. */
export function jpeg(largeur = 1, hauteur = 1) {
  const cote = (pixels) => pixels.toString(16).padStart(4, '0');
  return Buffer.concat([
    Buffer.from('ffd8ffe000104a46494600010100000100010000', 'hex'),
    Buffer.from('fffe0082', 'hex'),
    Buffer.alloc(128, 0x20),
    Buffer.from(`ffc0000b08${cote(hauteur)}${cote(largeur)}01011100`, 'hex'),
    Buffer.from('ffda0008010100003f0000ffd9', 'hex'),
  ]);
}
export const JPEG = jpeg();
export const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(64)]);
export const ECRAN = { 'x-trombine': 'ecran' };

/** Une clé d'envoi, comme le téléphone en choisit une par photo. */
export const nouvelleCle = () => crypto.randomBytes(12).toString('hex');

/** Sous 32 000 : plus haut, Linux prête ces numéros aux connexions ordinaires, et l'un d'eux serait parfois pris. */
export const portLibre = () => 20_000 + crypto.randomInt(12_000);

/** Attend que ce soit vrai, trente secondes au plus, sans se plaindre : la vérification qui suit dira ce qui manque. */
export async function jusqua(vrai) {
  for (const fin = Date.now() + 30_000; !(await vrai()) && Date.now() < fin;) {
    await new Promise((ok) => setTimeout(ok, 5));
  }
}

/** Regarde dix fois par seconde, dix secondes au plus. */
async function attendreQue(condition, sinon) {
  for (let essai = 0; essai < 100; essai++) {
    if (await condition()) return;
    await new Promise((ok) => setTimeout(ok, 100));
  }
  throw new Error(sinon);
}

/** Le programme ne dit rien dans sa fenêtre sous Windows : on lui demande directement s'il est là. */
export const attendreReponse = (adresse) =>
  attendreQue(
    async () => (await fetch(`${adresse}/sante`).catch(() => null))?.ok,
    'le programme ne répond pas',
  );

/** Il répond avant d'avoir fini : il écrit encore son certificat, puis ses réglages. */
export const attendrePret = (dossier) =>
  attendreQue(
    async () =>
      (await fs.readFile(path.join(dossier, 'journal.log'), 'utf8').catch(() => '')).includes('prêt :'),
    'le programme ne finit pas de démarrer',
  );

const vers = (adresse) => (options) => fetch(adresse, { redirect: 'manual', ...options });

export class Soiree {
  /** Après « arreter », reprend le même dossier et le même port, comme un programme relancé. */
  async demarrer() {
    this.dossier ??= await fs.mkdtemp(path.join(os.tmpdir(), 'trombine-'));
    const { dossier, gardien = null, reseau, cle } = this;
    this.application = await creerApplication({ dossier, gardien, reseau, cle, journal: () => {} });
    this.serveur = http.createServer(this.application.traiter);
    await new Promise((ok) => this.serveur.listen(this.port ?? 0, ok));
    this.port = this.serveur.address().port;
    this.application.ports.http = this.port;
    await this.application.reglages.garder();
  }

  async arreter() {
    this.serveur.closeAllConnections();
    await new Promise((ok) => this.serveur.close(ok));
  }

  async finir() {
    await this.arreter();
    await fs.rm(this.dossier, { recursive: true, force: true });
  }

  /** Le navigateur du PC. */
  pc(chemin, options) {
    return vers(`http://localhost:${this.port}${chemin}`)(options);
  }

  /** Un autre appareil : il passe par l'adresse réseau du PC. */
  ailleurs(chemin, options) {
    const [{ ip }] = adressesPossibles();
    return vers(`http://${ip}:${this.port}${chemin}`)(options);
  }

  envoyer({ corps = JPEG, entetes = {}, cle, code = this.application.reglages.code } = {}) {
    const headers = { 'content-type': 'image/jpeg', ...(cle && { 'x-envoi': cle }), ...entetes };
    return this.ailleurs(`/api/t/${code}/photos`, { method: 'POST', body: corps, headers });
  }

  /** Depuis le téléphone qui l'a envoyée. */
  retirer(cle, code = this.application.reglages.code) {
    return this.ailleurs(`/api/t/${code}/envois/${cle}`, { method: 'DELETE' });
  }

  async liste() {
    return (await this.pc('/api/ecran/liste')).json();
  }

  regler(cle, valeur) {
    const body = JSON.stringify({ cle, valeur });
    return this.pc('/api/ecran/reglages', { method: 'POST', body, headers: ECRAN });
  }
}
