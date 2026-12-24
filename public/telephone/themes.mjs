// Les thèmes proposés par le PC, et celui qui est porté.

import { imagesDuTheme } from '../moteur/themes.mjs';

import { prendreDeLAvance, toutEstPret } from './avance.mjs';
import { changer, ecouter, etat } from './etat.mjs';
import { rhabiller } from './habillage.mjs';
import { retirerLeReste } from './offre.mjs';
import { demander, signaler } from './pc.mjs';

/** La police du message : sans elle, le premier dessin utiliserait une police de secours. */
const chargerPolice = () => document.fonts.load('80px "Carter One"', 'Joyeux Noël').catch(() => null);

export async function changerTheme(theme) {
  for (const pose of etat.poses) pose.choisie = false; // une tenue n'existe que dans son thème
  changer({ theme, tenueCommune: null, choisie: null }, 'choix');
  const images = await imagesDuTheme(theme, signaler);
  if (etat.theme !== theme) return; // un autre a été choisi entre-temps
  etat.images = images;
  rhabiller();
  changer({}, 'scene', 'choix');
}

/** Relue si elle change sur le PC : le thème porté reste s'il y est encore, sinon le premier le remplace. */
async function chargerLaListe() {
  await chargerPolice();
  const reponse = await demander('/themes');
  if (!reponse.ok) throw new Error(`le PC répond ${reponse.status}`);
  Object.assign(etat, await reponse.json()); // { themes, fonds }
  const porte = etat.themes.find(({ id }) => id === etat.theme.id);
  if (porte) etat.theme = porte;
  else await changerTheme(etat.themes[0]);
  retirerLeReste();
}

/** Combien d'images a ce qui est porté : le thème, et les tenues prises dans d'autres. */
const dejaLa = () => [etat, ...etat.ailleurs.values()].reduce((total, { images }) => total + images.size, 0);

/** Charge les thèmes, et reprend où il en était chaque fois que le PC répond, si le Wi-Fi a coupé. */
export function brancherThemes() {
  let enCours = false;
  const poursuivre = async () => {
    if (enCours || toutEstPret()) return;
    enCours = true;
    try {
      if (etat.themes.length === 0) await chargerLaListe();
      const avant = dejaLa();
      await prendreDeLAvance();
      if (dejaLa() !== avant) changer({}, 'scene'); // une image perdue en route est revenue : elle se voit aussitôt
    } catch (error) {
      signaler(`thèmes non chargés : ${error}`);
    } finally {
      enCours = false;
    }
  };
  let offre; // l'empreinte de ce que le PC propose
  ecouter('liaison', () => {
    const avant = offre;
    ({ offre } = etat.pc);
    // Perdue en route, la liste est redemandée à la prochaine réponse du PC : un thème décoché ne doit pas rester.
    if (avant !== undefined && avant !== offre) chargerLaListe().catch(() => (offre = avant));
  });
  ecouter('pc-revenu', poursuivre);
  void poursuivre();
}
