// « Faire l'affiche de la soirée », dans la fin de soirée : toutes les photos de l'écran sur une grande image, rangée avec
// elles dans « Affiches ». Retirer une photo ensuite l'efface : il suffit de la refaire.

import { $ } from '../../commun/dom.mjs';

import { dessinerAffiche } from '../affiche/dessiner.mjs';
import { PHOTOS_PAR_AFFICHE } from '../affiche/disposition.mjs';
import { textesDeLAffiche } from '../affiche/mots.mjs';
import { etat } from '../etat.mjs';
import { ENTETE } from '../pc.mjs';

const dire = (texte) => Object.assign($('fin-affiche-etat'), { textContent: texte, hidden: !texte });

/** Les photos qu'elle montre vont avec elle : le PC la refuse si l'une a été retirée entre-temps. */
async function envoyer(image, ids) {
  const reponse = await fetch(`/api/ecran/affiche?photos=${ids.join(',')}`, {
    method: 'POST',
    headers: { ...ENTETE, 'Content-Type': 'image/jpeg' },
    body: image,
  });
  return reponse.ok;
}

function montrer(image) {
  const apercu = $('fin-apercu');
  if (apercu.src) URL.revokeObjectURL(apercu.src);
  Object.assign(apercu, { src: URL.createObjectURL(image), hidden: false });
}

export async function faireAffiche() {
  const photos = [...etat.photos.values()].slice(-PHOTOS_PAR_AFFICHE);
  const ids = photos.map(({ id }) => id);
  $('fin-affiche').disabled = true;
  dire('L’affiche se prépare…');
  try {
    const textes = textesDeLAffiche(photos, etat.reglages);
    const image = await dessinerAffiche(ids, textes, (faites) =>
      dire(`L’affiche se prépare : ${faites} photos sur ${ids.length}.`),
    );
    if (!(await envoyer(image, ids))) throw new Error('refusée');
    montrer(image);
    dire('Elle est dans le dossier des photos, « Affiches ».');
  } catch {
    dire('L’affiche n’a pas pu se faire : une photo vient peut-être d’être retirée. Réessaie.');
  } finally {
    $('fin-affiche').disabled = false;
  }
}

/** À l'ouverture de la fin de soirée : le bouton, s'il y a des photos, et rien de l'affiche d'avant. */
export function preparerAffiche() {
  $('fin-affiche').hidden = etat.photos.size === 0;
  $('fin-apercu').hidden = true;
  dire('');
}
