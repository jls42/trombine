// Enchaîne les scènes : quand changer, et quoi montrer.

import { $ } from '../commun/dom.mjs';

import { ecouter, etat, prevenir } from './etat.mjs';
import { Programme } from './programme.mjs';
import { duree, estTemps } from './rythme.mjs';
import { effacerDesScenes, montrerScene } from './scenes/scenes.mjs';

export const regie = {
  programme: new Programme(),
  plan: null, // ce qui est à l'écran : { scene, id, nouvelle }
  enPause: false,
  depuis: 0,
  echeance: 0,
  figeeJusqua: 0, // rien ne change de soi-même avant ce moment
  occupee: false,
};

/** Montre un plan. S'il échoue (photo abîmée, ou retirée entre-temps), le prochain tic passera à la suite. */
export async function jouer(plan) {
  if (!plan || regie.occupee) return;
  regie.occupee = true;
  try {
    await montrerScene(plan);
    const depuis = performance.now();
    Object.assign(regie, { plan, depuis, echeance: depuis + duree(plan) });
    prevenir('plan', plan);
    if (plan.id && !etat.photos.has(plan.id)) retirer(plan.id);
  } catch {
    regie.echeance = 0;
  } finally {
    regie.occupee = false;
  }
}

function tic() {
  if (etat.tele) return; // la télé attend ce que le PC lui dit de montrer
  if (regie.enPause || regie.occupee || $('scenes').hidden || !estTemps(regie, performance.now())) return;
  void jouer(regie.programme.suivant(etat.reglages.affichage, regie.plan?.id));
}

function retirer(id) {
  const enGrand = regie.plan?.id === id;
  effacerDesScenes(id, enGrand);
  if (!enGrand) return;
  Object.assign(regie, { plan: null, echeance: 0 });
  prevenir('plan', null);
}

/** Plus rien à montrer : le compte à rebours s'est effacé, et aucune photo ne prend sa place. */
export function oublierPlan() {
  Object.assign(regie, { plan: null, echeance: 0 });
  prevenir('plan', null);
}

export function brancherRegie() {
  ecouter('liste', () => regie.programme.actualiser([...etat.photos.keys()]));
  ecouter('retiree', retirer);
  // Le nouveau choix se voit tout de suite.
  ecouter('reglages', () => Object.assign(regie, { echeance: 0 }));
  setInterval(tic, 250);
}
