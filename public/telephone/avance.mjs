// Ce que le téléphone charge d'avance, pendant que la personne cadre : la photo n'attend pas, et un Wi-Fi qui coupe
// ne prive de rien.

import { quandLibre } from '../commun/priorite.mjs';
import { enSuite } from '../commun/suite.mjs';
import { prechaufferDecoupeur } from '../moteur/fond/decoupeur.mjs';
import { imagesDuTheme, themePret } from '../moteur/themes.mjs';
import { prechauffer } from '../moteur/visages/detecteur.mjs';

import { etat } from './etat.mjs';
import { parInternet, signaler } from './pc.mjs';

const ASSEZ = 4;

/** Par Internet, chacun paie ses données : quelques thèmes suffisent pour « Surprise ». */
const aCharger = () => (parInternet ? etat.themes.slice(0, ASSEZ) : etat.themes);

export const toutEstPret = () => etat.themes.length > 0 && aCharger().every(themePret);

/** Le détecteur de visages, plus utile que les autres thèmes, puis ceux-ci un par un. */
export async function prendreDeLAvance() {
  await prechauffer();
  await prechaufferDecoupeur();
  const manquants = aCharger().filter((theme) => !themePret(theme));
  await enSuite(manquants, async (theme) => {
    await quandLibre();
    return imagesDuTheme(theme, signaler);
  });
}
