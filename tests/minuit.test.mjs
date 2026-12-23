import assert from 'node:assert/strict';
import { test } from 'node:test';

import { minuitDe, minutesAvantMinuit, moment, planDEssai, planDeMinuit } from '../public/commun/minuit.mjs';

/** Une heure de l'horloge du PC, à la française : les mois comptent à partir de 0. */
const le = (...morceaux) => new Date(...morceaux).getTime();
const NOUVEL_AN = { fete: 'jour-de-l-an', minuit: true };
const AN_2027 = le(2027, 0, 1);

test('le décompte prend la dernière minute de l’année, et les vœux la première', () => {
  assert.equal(planDeMinuit(le(2026, 11, 31, 23, 58, 59), NOUVEL_AN), null);
  assert.deepEqual(planDeMinuit(le(2026, 11, 31, 23, 59), NOUVEL_AN), {
    scene: 'minuit',
    cible: AN_2027,
    fin: AN_2027 + 60_000,
  });
  assert.equal(
    planDeMinuit(le(2027, 0, 1, 0, 0, 30), NOUVEL_AN)?.cible,
    AN_2027,
    'écran ouvert après minuit',
  );
  assert.equal(planDeMinuit(le(2027, 0, 1, 0, 1), NOUVEL_AN), null, 'les photos reviennent');
  assert.equal(planDeMinuit(le(2026, 11, 30, 23, 59, 30), NOUVEL_AN), null, 'la veille');
  assert.equal(minuitDe(le(2026, 11, 31, 12)), AN_2027);
});

test('seulement pour le jour de l’an, et pas si on l’a coupé', () => {
  const instant = le(2026, 11, 31, 23, 59, 50);
  assert.equal(planDeMinuit(instant, { fete: 'noel', minuit: true }), null);
  assert.equal(planDeMinuit(instant, { ...NOUVEL_AN, minuit: false }), null);
  assert.ok(planDeMinuit(instant, { fete: 'jour-de-l-an' }), 'sans le réglage, il est en marche');
  assert.equal(planDeMinuit(instant), null, 'les réglages ne sont pas encore lus');
});

test('les secondes qui restent, puis l’année qui commence', () => {
  const plan = { cible: AN_2027 };
  assert.deepEqual(moment(AN_2027 - 60_000, plan), { secondes: 60, annee: null });
  assert.deepEqual(moment(AN_2027 - 10_001, plan), { secondes: 11, annee: null });
  assert.deepEqual(moment(AN_2027 - 1, plan), { secondes: 1, annee: null });
  assert.deepEqual(moment(AN_2027, plan), { secondes: 0, annee: 2027 });
  assert.deepEqual(moment(AN_2027 + 59_000, plan), { secondes: 0, annee: 2027 });
});

test('l’essai : un minuit dans quinze secondes, qui souhaite la bonne année de l’an qui vient', () => {
  const instant = le(2026, 11, 19, 20);
  const essai = planDEssai(instant);
  assert.equal(essai.cible - instant, 15_000);
  assert.ok(essai.essai && essai.fin > essai.cible);
  assert.equal(moment(essai.cible, essai).annee, 2027, 'en décembre, déjà la suivante');
  const auPrintemps = planDEssai(le(2027, 4, 5));
  assert.equal(moment(auPrintemps.cible, auPrintemps).annee, 2027);
});

test('dans les dix minutes d’avant, l’écran annonce minuit', () => {
  assert.equal(minutesAvantMinuit(le(2026, 11, 31, 23, 49, 59), NOUVEL_AN), null);
  assert.equal(minutesAvantMinuit(le(2026, 11, 31, 23, 50), NOUVEL_AN), 10);
  assert.equal(minutesAvantMinuit(le(2026, 11, 31, 23, 58, 59), NOUVEL_AN), 1);
  assert.equal(minutesAvantMinuit(le(2026, 11, 31, 23, 59), NOUVEL_AN), null, 'le décompte a commencé');
  assert.equal(minutesAvantMinuit(le(2026, 11, 31, 23, 55), { fete: 'noel' }), null);
  assert.equal(minutesAvantMinuit(le(2026, 11, 31, 23, 55), { ...NOUVEL_AN, minuit: false }), null);
});
