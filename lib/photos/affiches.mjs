// Les affiches de la soirée, rangées avec les photos dans leur sous-dossier : on les trouve en ouvrant le dossier des photos,
// et le diaporama, qui ne lit que les fichiers du dossier lui-même, ne les montre pas. Une par jour : la refaire la remplace.
// Sous Windows, un autre programme peut tenir une affiche ouverte : comme la corbeille des photos, on réessaie de
// l'effacer à chaque passage, jusqu'à y arriver.

import fs from 'node:fs/promises';
import path from 'node:path';

import { enInsistant } from './disque.mjs';

export const SOUS_DOSSIER = 'Affiches';

const deuxChiffres = (n) => String(n).padStart(2, '0');

export class Affiches {
  #journal;
  #aEffacer = false;

  /** @param {string} photos le dossier des photos de l'écran */
  constructor(photos, journal = () => {}) {
    this.chemin = path.join(photos, SOUS_DOSSIER);
    this.#journal = journal;
  }

  /** N'apparaît que complète : écriture, puis renommage. @returns {Promise<string>} son nom */
  async enregistrer(image, date = new Date()) {
    const jour = [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(deuxChiffres).join('-');
    const nom = `affiche_${jour}.jpg`;
    const temporaire = path.join(this.chemin, `.${nom}`);
    await fs.mkdir(this.chemin, { recursive: true });
    await fs.writeFile(temporaire, image);
    await enInsistant(() => fs.rename(temporaire, path.join(this.chemin, nom)));
    return nom;
  }

  /** Une affiche montre toutes les photos : une seule retirée, et elles disparaissent toutes. N'échoue jamais. */
  async effacer() {
    this.#aEffacer = true;
    try {
      await enInsistant(() => fs.rm(this.chemin, { recursive: true, force: true }));
      this.#aEffacer = false;
    } catch (error) {
      this.#journal(`effacement des affiches remis à plus tard (${error.code})`);
    }
  }

  /** Reprend un effacement remis à plus tard : à chaque lecture de la liste des photos. */
  async insister() {
    if (this.#aEffacer) await this.effacer();
  }
}
