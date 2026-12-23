// Envoie une image en suivant sa progression. Un Wi-Fi lent n'est pas une panne : on n'abandonne que si plus rien ne passe.
// « fetch » ne sait pas dire où en est un envoi ; XMLHttpRequest, si.

import { BASE, parInternet } from '../pc.mjs';

const SILENCE = parInternet ? 60_000 : 20_000; // ms sans que rien n'avance
const REPONSE = 60_000; // ms : partie du navigateur, la photo attend encore son tour dans le téléphone

/** Coupe la demande au bout du délai. À rappeler chaque fois que ça avance. */
function surveiller(demande) {
  let garde;
  demande.addEventListener('loadend', () => clearTimeout(garde));
  return (delai) => {
    clearTimeout(garde);
    garde = setTimeout(() => demande.abort(), delai);
  };
}

/**
 * @param {string} chemin
 * @param {{image: Blob, entetes: Map<string, string>}} envoi
 * @param {(part: number) => void} suivre de 0 à 1
 * @returns {Promise<{statut: number, corps: object}>} rejetée si la liaison coupe
 */
export function transmettre(chemin, { image, entetes }, suivre) {
  return new Promise((ok, ko) => {
    const demande = new XMLHttpRequest();
    const patienter = surveiller(demande);
    demande.open('POST', BASE + chemin);
    demande.responseType = 'json';
    for (const [nom, valeur] of entetes) demande.setRequestHeader(nom, valeur);
    demande.upload.addEventListener('progress', ({ loaded, total }) => {
      patienter(SILENCE);
      suivre(loaded / total);
    });
    demande.upload.addEventListener('load', () => patienter(REPONSE));
    demande.addEventListener('loadend', () => {
      const { status: statut, response: corps } = demande;
      if (statut && corps) ok({ statut, corps });
      else ko(new Error('la liaison a coupé'));
    });
    patienter(SILENCE);
    demande.send(image);
  });
}
