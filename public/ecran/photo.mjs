// Ouvre une photo pour en dessiner une copie plus petite.

/**
 * Décodée d'un bloc, et à refermer avec « close() » une fois dessinée. Avec une balise « img », Chrome garde le fichier et
 * l'image décodée bien après usage : les grandes scènes montaient à 650 Mo. Ainsi, elles se contentent de 220.
 * @param {ImageBitmapOptions} [taille] pour la décoder directement plus petite
 * @returns {Promise<ImageBitmap>}
 */
export async function ouvrirPhoto(id, taille) {
  const reponse = await fetch(`/photos/${id}`);
  if (!reponse.ok) throw new Error(`photo ${id} absente`);
  return createImageBitmap(await reponse.blob(), taille); // une photo couchée, copiée à la main, est remise droite
}
