// Les affiches de la soirée, rangées avec les photos dans leur sous-dossier : on les trouve en ouvrant le dossier des photos,
// et le diaporama, qui ne lit que les fichiers du dossier lui-même, ne les montre pas. Une par jour : la refaire la remplace.

import fs from 'node:fs/promises';
import path from 'node:path';

import { enInsistant } from './disque.mjs';

export const SOUS_DOSSIER = 'Affiches';

const deuxChiffres = (n) => String(n).padStart(2, '0');

export class Affiches {
  /** @param {string} photos le dossier des photos de l'écran */
  constructor(photos) {
    this.chemin = path.join(photos, SOUS_DOSSIER);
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

  /** Une affiche montre toutes les photos : une seule retirée, et elles disparaissent toutes. */
  effacer() {
    return enInsistant(() => fs.rm(this.chemin, { recursive: true, force: true }));
  }
}
