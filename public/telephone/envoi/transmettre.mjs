// Envoie une image en suivant sa progression. Un Wi-Fi lent n'est pas une panne : on n'abandonne que si plus rien ne passe.
// « fetch » ne sait pas dire où en est un envoi ; XMLHttpRequest, si.

import { BASE, parInternet } from '../pc.mjs';

const SILENCE = parInternet ? 60_000 : 20_000; // ms sans que rien n'avance

/**
 * @param {string} chemin
 * @param {{image: Blob, entetes: Map<string, string>}} envoi
 * @param {(part: number) => void} suivre de 0 à 1
 * @returns {Promise<{statut: number, corps: object}>} rejetée si la liaison coupe
 */
export function transmettre(chemin, { image, entetes }, suivre) {
  return new Promise((ok, ko) => {
    const demande = new XMLHttpRequest();
    let garde;
    const patienter = () => {
      clearTimeout(garde);
      garde = setTimeout(() => demande.abort(), SILENCE);
    };
    demande.open('POST', BASE + chemin);
    demande.responseType = 'json';
    for (const [nom, valeur] of entetes) demande.setRequestHeader(nom, valeur);
    demande.upload.addEventListener('progress', ({ loaded, total }) => {
      patienter();
      suivre(loaded / total);
    });
    demande.addEventListener('loadend', () => {
      clearTimeout(garde);
      const { status: statut, response: corps } = demande;
      if (statut && corps) ok({ statut, corps });
      else ko(new Error('la liaison a coupé'));
    });
    patienter();
    demande.send(image);
  });
}
