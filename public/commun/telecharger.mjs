// Un gros fichier, en disant où il en est.

/**
 * @param {string} adresse
 * @param {(part: number) => void} suivre de 0 à 1 ; jamais appelé si la taille n'est pas annoncée
 * @returns {Promise<Uint8Array>}
 */
export async function telecharger(adresse, suivre) {
  const reponse = await fetch(adresse);
  if (!reponse.ok) throw new Error(`${adresse} : ${reponse.status}`);
  const total = Number(reponse.headers.get('content-length'));
  let recus = 0;
  const compteur = new TransformStream({
    transform(morceau, suite) {
      recus += morceau.length;
      if (total) suivre(Math.min(1, recus / total));
      suite.enqueue(morceau);
    },
  });
  return new Uint8Array(await new Response(reponse.body.pipeThrough(compteur)).arrayBuffer());
}
