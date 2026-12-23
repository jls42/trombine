// Un gros fichier, en disant où il en est. Demandé deux fois en même temps, il ne passe qu'une fois sur le Wi-Fi.

import { quandLibre } from './priorite.mjs';

const enCours = new Map(); // par adresse : ce qui arrive, et qui le suit

async function lire(adresse, suivre) {
  const reponse = await fetch(adresse);
  if (!reponse.ok) throw new Error(`${adresse} : ${reponse.status}`);
  const total = Number(reponse.headers.get('content-length'));
  let recus = 0;
  const compteur = new TransformStream({
    async transform(morceau, suite) {
      await quandLibre(); // une photo part : on ne lit plus rien, et le Wi-Fi se libère
      recus += morceau.length;
      if (total) suivre(Math.min(1, recus / total));
      suite.enqueue(morceau);
    },
  });
  return new Uint8Array(await new Response(reponse.body.pipeThrough(compteur)).arrayBuffer());
}

/**
 * @param {string} adresse
 * @param {(part: number) => void} [suivre] de 0 à 1 ; jamais appelé si la taille n'est pas annoncée
 * @returns {Promise<Uint8Array>}
 */
export function telecharger(adresse, suivre) {
  const course = enCours.get(adresse) ?? { suivis: new Set() };
  if (suivre) course.suivis.add(suivre);
  if (enCours.has(adresse)) return course.octets;
  enCours.set(adresse, course);
  course.octets = lire(adresse, (part) => course.suivis.forEach((prevenir) => prevenir(part))).finally(() =>
    enCours.delete(adresse),
  );
  return course.octets;
}
