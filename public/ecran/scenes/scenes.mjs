// Les scènes, et le passage en fondu de l'une à l'autre.

import { $ } from '../../commun/dom.mjs';

import * as globe from './globe.mjs';
import * as minuit from './minuit.mjs';
import * as mur from './mur.mjs';
import * as sapin from './sapin.mjs';
import * as une from './une.mjs';

const SCENES = new Map(Object.entries({ une, mur, sapin, globe, minuit }));
const FIN_DU_FONDU = 1500;

let visible = null;

/** Libère la mémoire des scènes cachées, une fois le fondu terminé. */
function nettoyer() {
  for (const [nom, scene] of SCENES) if (nom !== visible) scene.vider();
}

/** Prépare la scène, puis la montre. Échoue si la photo est abîmée ou retirée entre-temps. */
export async function montrerScene(plan) {
  await SCENES.get(plan.scene).montrer(plan);
  for (const nom of SCENES.keys()) $(`scene-${nom}`).classList.toggle('visible', nom === plan.scene);
  if (visible !== plan.scene) setTimeout(nettoyer, FIN_DU_FONDU);
  visible = plan.scene;
}

/** Une photo retirée quitte l'écran immédiatement, où qu'elle soit. */
export function effacerDesScenes(id, enGrand) {
  for (const element of document.querySelectorAll(`[data-photo="${id}"]`)) element.remove();
  if (enGrand) SCENES.get(visible).vider();
}
