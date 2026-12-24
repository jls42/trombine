// Ce que contient le dossier, relu à chaque passage. Une photo n'est montrée que si elle n'a pas
// bougé entre deux passages : une copie par câble encore en cours attend son tour.

import fs from 'node:fs/promises';
import path from 'node:path';

import { enSuite } from '../../public/commun/suite.mjs';
import { lireOuRefaire } from './disque.mjs';
import { marqueDe } from './empreintes.mjs';
import { aChange, nouvelleFiche, verifier } from './fiche.mjs';

export class Inventaire {
  #dossier;
  #journal;
  #fiches = new Map(); // nom de fichier -> fiche
  refaitLe = -Infinity; // quand le dossier, disparu en pleine soirée, a été refait vide

  constructor(dossier, journal) {
    this.#dossier = dossier;
    this.#journal = journal;
  }

  /** De la plus ancienne à la plus récente. */
  get montrables() {
    return [...this.#fiches.values()]
      .filter(({ etat }) => etat === 'valide')
      .sort((a, b) => a.date - b.date || a.nom.localeCompare(b.nom));
  }

  /** Cherche parmi tous les fichiers, montrables ou non : on doit toujours pouvoir retirer une photo. */
  trouver(id) {
    return [...this.#fiches.values()].find((fiche) => fiche.id === id) ?? null;
  }

  /** La photo reçue pour cette clé d'envoi, même avant un redémarrage du programme. */
  trouverEnvoi(cle) {
    const marque = marqueDe(cle);
    return [...this.#fiches.values()].find((fiche) => fiche.marque === marque) ?? null;
  }

  noter(fiche) {
    this.#fiches.set(fiche.nom, fiche);
  }

  rayer(nom) {
    this.#fiches.delete(nom);
  }

  /** @param {Corbeille} corbeille fichiers déjà retirés, à ne pas remontrer */
  async relire(corbeille) {
    // Une photo peut arriver du téléphone pendant ce passage : seules celles déjà connues
    // au départ peuvent être déclarées disparues à la fin.
    const disparues = new Set(this.#fiches.keys());
    const entrees = await lireOuRefaire(this.#dossier, () => {
      this.refaitLe = Date.now();
      this.#journal(`le dossier « ${path.basename(this.#dossier)} » avait disparu : refait, vide`);
    });
    const noms = entrees.filter((entree) => entree.isFile()).map(({ name }) => name);
    const visibles = noms.filter((nom) => !nom.startsWith('.') && !corbeille.contient(nom));
    await enSuite(visibles, async (nom) => (await this.#examiner(nom)) && disparues.delete(nom));
    for (const nom of disparues) this.rayer(nom);
  }

  async #examiner(nom) {
    const chemin = path.join(this.#dossier, nom);
    const etat = await fs.stat(chemin).catch(() => null);
    if (!etat) return false;
    const connue = this.#fiches.get(nom);
    if (aChange(connue, etat)) this.noter(nouvelleFiche(nom, etat));
    else if (connue.etat === 'a-verifier') await verifier(connue, chemin, this.#journal);
    return true;
  }
}
