// Minuit, le 31 décembre : le PC lance le compte à rebours quoi que montre l'écran, pause et QR code compris, puis rend la
// main aux photos. La télé n'en décide rien : elle reçoit ce plan comme les autres.

import { $ } from '../commun/dom.mjs';
import { minutesAvantMinuit, planDEssai, planDeMinuit } from '../commun/minuit.mjs';
import { accorder } from '../commun/texte.mjs';

import { etat, prevenir } from './etat.mjs';
import { dansLAppli } from './ici.mjs';
import { jouer, oublierPlan, regie } from './regie.mjs';

const INTERVALLE = 250;
/** Dans l'appli Android, la télé est une seconde page, qui défile seule : l'essai s'y joue aussi. */
const autrePage = dansLAppli ? new BroadcastChannel('minuit') : null;

let demande = null; // l'essai, en attente de son tour

/** Les photos reviennent : la suivante, même en pause, sinon l'écran d'attente. */
function rendreLaMain() {
  const suite = regie.programme.suivant(etat.reglages.affichage);
  if (suite) void jouer(suite);
  else oublierPlan();
}

/** Dans les dix minutes d'avant, un mot discret : le temps de réunir tout le monde. */
function annoncer(maintenant) {
  const minutes = minutesAvantMinuit(maintenant, etat.reglages);
  const texte = minutes === null ? '' : `Minuit dans ${accorder(minutes, 'minute')}`;
  if (texte === $('minuit-bientot').textContent) return;
  $('minuit-bientot').textContent = texte;
  $('minuit-bientot').hidden = !texte;
  prevenir('image');
}

function veiller() {
  const maintenant = Date.now();
  annoncer(maintenant);
  if (regie.occupee) return; // une scène se prépare : au prochain tour
  const enCours = regie.plan?.scene === 'minuit';
  const plan = demande ?? (enCours ? null : planDeMinuit(maintenant, etat.reglages));
  demande = null;
  if (plan) void jouer(plan);
  else if (enCours && maintenant >= regie.plan.fin) rendreLaMain();
}

/** Le même, dans quinze secondes : pour le voir avant le grand soir. */
export function essayerMinuit() {
  demande = planDEssai(Date.now());
  autrePage?.postMessage(demande);
}

export function brancherMinuit() {
  if (etat.tele) return;
  setInterval(veiller, INTERVALLE);
  autrePage?.addEventListener('message', ({ data }) => {
    demande = data;
  });
}
