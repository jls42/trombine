// Ce que les essais dans Chrome ont en commun : une soirée, des téléphones simulés, l'écran du PC.

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { chromium, devices } from 'playwright-core';

import { Soiree } from './aides.mjs';

export class Parcours {
  soiree = new Soiree();
  erreurs = []; // erreurs JavaScript des pages
  dehors = []; // requêtes qui quittent le PC : il ne doit y en avoir aucune

  /**
   * @param {{sortie?: string, args?: string[], gardien?: object, reseau?: object}} options captures, options de Chrome, gardien
   *   factice, et ce que dit le pare-feu
   */
  static async ouvrir({
    sortie = path.join(os.tmpdir(), 'trombine-essai'),
    args = [],
    gardien,
    reseau,
  } = {}) {
    const parcours = new Parcours();
    Object.assign(parcours.soiree, { gardien, reseau });
    parcours.sortie = sortie;
    await fs.mkdir(sortie, { recursive: true });
    await parcours.soiree.demarrer();
    parcours.navigateur = await chromium.launch({ channel: 'chrome', headless: true, args });
    return parcours;
  }

  async #page(nom, options) {
    const page = await (await this.navigateur.newContext(options)).newPage();
    page.on('pageerror', (erreur) => this.erreurs.push(`${nom} : ${erreur.message}`));
    page.on('request', (requete) => {
      const { protocol, hostname, port } = new URL(requete.url());
      const { http, https } = this.soiree.application.ports;
      const ici = !protocol.startsWith('http') || [http, https].includes(Number(port));
      if (!ici) this.dehors.push(`${nom} -> ${hostname}`);
    });
    return page;
  }

  /** Un téléphone qui a scanné le code. Il passe par l'adresse réseau du PC, comme en vrai. */
  async telephone(options = {}) {
    const {
      invite = false,
      avant = () => {},
      attendreThemes = true,
      appareil = devices['Pixel 7'],
    } = options;
    const { url, invites } = await this.soiree.application.liaison.adresse();
    const [nom, adresse] = invite ? ['invité', invites] : ['téléphone', url];
    const page = await this.#page(nom, { ...appareil });
    await avant(page);
    await page.goto(adresse);
    const relie = () => ['Relié au PC', 'Prêt'].includes(document.querySelector('#liaison').textContent); // « Prêt » : l'appli Android
    await page.waitForFunction(relie);
    if (attendreThemes) await page.waitForSelector('#rangee-themes .choix', { state: 'attached' });
    return page;
  }

  /** Edge sous Windows, là où l'écran servira : quelques consignes lui sont propres. `avant` prépare la page vierge. */
  async ecran(viewport = { width: 1280, height: 720 }, avant = () => {}) {
    const { userAgent } = devices['Desktop Edge'];
    const page = await this.#page('écran', { viewport, userAgent });
    await avant(page);
    await page.goto(`http://localhost:${this.soiree.port}/ecran`);
    return page;
  }

  /** Le grand écran, « Passer aux photos » déjà touché : à son ouverture, il montre toujours le QR code. */
  async diaporama(viewport) {
    const page = await this.ecran(viewport);
    await page.click('#fermer-qr');
    return page;
  }

  /** Prend la photo et attend la fin de la recherche des visages, au plus `patience` millisecondes. */
  async photographier(page, photo, patience = 30_000) {
    await page.evaluate(() => {
      document.querySelector('#aide-retouche').textContent = ''; // celle de la photo précédente
    });
    await page.setInputFiles('#appareil', photo);
    const finie = () => document.querySelector('#aide-retouche').textContent !== '';
    await page.waitForFunction(finie, null, { timeout: patience });
  }

  /**
   * Comme « waitForFunction », pour un contrôle asynchrone : lui prendrait la promesse elle-même pour une réponse.
   * @param {() => Promise<boolean>} controle exécuté dans la page
   */
  async attendre(page, controle, patience = 60_000) {
    for (const fin = Date.now() + patience; Date.now() < fin;) {
      if (await page.evaluate(controle)) return;
      await page.waitForTimeout(100);
    }
    throw new Error(`jamais vrai : ${controle}`);
  }

  /** Attend que les gens soient dans leur décor, révélation finie. */
  async voyager(page) {
    await this.attendre(page, async () => {
      const { etat } = await import('/telephone/etat.mjs');
      return Boolean(etat.gens && etat.lieu);
    });
    await page.waitForTimeout(1500);
  }

  /** Porte un thème entier sur la photo : en retouche, on choisit plutôt chaque chose à part. */
  async porterLeTheme(page, rang) {
    await page.evaluate(async (i) => {
      const { etat } = await import('/telephone/etat.mjs');
      const { choisirTheme } = await import('/telephone/surprise.mjs');
      const { inviterLaMascotte } = await import('/telephone/decorations.mjs');
      await choisirTheme(etat.themes[i % etat.themes.length]);
      inviterLaMascotte();
    }, rang);
    await page.waitForTimeout(300);
  }

  capturer(page, nom) {
    return page.screenshot({ path: path.join(this.sortie, `${nom}.png`) });
  }

  /**
   * Mémoire réelle d'une page, en Mo : tout son processus, toiles et images comprises. Le tas JavaScript seul
   * ne verrait pas une photo oubliée. Linux seulement.
   */
  async memoire(page) {
    const cdp = await page.context().newCDPSession(page);
    // Chrome rend ses caches comme sur un téléphone à court de mémoire : seul compte ce qui reste.
    await cdp.send('Memory.simulatePressureNotification', { level: 'critical' });
    await page.waitForTimeout(1500);
    const { processInfo } = await (
      await this.navigateur.newBrowserCDPSession()
    ).send('SystemInfo.getProcessInfo');
    const pages = processInfo.filter(({ type }) => type === 'renderer');
    const tailles = pages.map(async ({ id }) => {
      const texte = await fs.readFile(`/proc/${id}/smaps_rollup`, 'utf8');
      return Number(/^Pss:\s+(\d+)/m.exec(texte)[1]) / 1024;
    });
    return Math.round(Math.max(...(await Promise.all(tailles))));
  }

  async finir() {
    await this.navigateur.close();
    await this.soiree.finir();
    assert.deepEqual(this.erreurs, [], 'erreurs dans les pages');
    assert.deepEqual(this.dehors, [], 'rien ne doit sortir du PC');
  }
}

const ENVOYEE = "C'est envoyé ! Elle passera à l'écran.";

export const attendreResultat = (page, texte = ENVOYEE) =>
  page.waitForSelector(`#resultat:text-is("${texte}")`, { timeout: 60_000 });

/** Joue des essais nommés, l'un après l'autre ; ou ceux dont le titre contient `mot`. */
export async function jouer(essais, mot, executer) {
  for (const [nom, essai] of Object.entries(essais).filter(([titre]) => titre.includes(mot ?? ''))) {
    await executer(essai);
    console.log(`bon : ${nom}`);
  }
}
