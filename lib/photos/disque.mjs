// Le disque d'une vraie soirée : sous Windows, un antivirus ou une copie en cours tient parfois un fichier, et quelqu'un peut
// jeter ou renommer le dossier des photos.

import fs from 'node:fs/promises';

const VERROUS = new Set(['EPERM', 'EBUSY', 'EACCES']);

export const verrouille = (erreur) => VERROUS.has(erreur.code);

/** Recommence un peu plus tard tant que le fichier est tenu par un autre programme. */
export async function enInsistant(action, essais = 6, essai = 1) {
  try {
    return await action();
  } catch (error) {
    if (!verrouille(error) || essai >= essais) throw error;
    await new Promise((ok) => setTimeout(ok, 80 * essai));
    return enInsistant(action, essais, essai + 1);
  }
}

const lire = (dossier) => fs.readdir(dossier, { withFileTypes: true });

/** Il est là quand même : revenu entre-temps, ou un lien vers un disque retiré. La relecture le dira. */
const saufDejaLa = (erreur) => {
  if (erreur.code !== 'EEXIST') throw erreur;
};

/**
 * Lit un dossier, et refait celui qui a disparu : la photo suivante a où se ranger. Lui seul : si celui qui le contient manque
 * aussi, tout le disque est parti, et l'erreur doit se voir.
 * @param {() => void} refait appelée quand il vient d'être refait
 */
export async function lireOuRefaire(dossier, refait) {
  try {
    return await lire(dossier);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    await fs.mkdir(dossier).then(refait, saufDejaLa);
    return lire(dossier);
  }
}
