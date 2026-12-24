// L'accueil du grand écran tient-il, du vieux projecteur au grand ?

import assert from 'node:assert/strict';

const PROJECTEURS = [
  [800, 600],
  [1024, 768],
  [1280, 720],
  [1920, 1080],
];

/** Rien ne déborde, rien ne se recouvre, et un téléphone peut lire chaque code depuis la salle. */
export async function verifierLaPlace(parcours, page, vue) {
  for (const [width, height] of PROJECTEURS) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(150);
    const place = await page.evaluate(() => {
      const visibles = (choix) => [...document.querySelectorAll(choix)].filter((e) => e.checkVisibility());
      const bas = Math.max(
        ...visibles('.relier .carte, .sans-code, .relier button, .relier label').map(
          (e) => e.getBoundingClientRect().bottom,
        ),
      );
      return {
        libre: innerHeight - document.querySelector('#barre').offsetHeight - bas, // elle sort dès que la souris bouge, et dépasse la légende
        codes: visibles('.relier canvas').map((e) => e.getBoundingClientRect().width / innerHeight),
        dedans: visibles('.relier *')
          .map((e) => e.getBoundingClientRect())
          .every(({ top, right }) => top >= 0 && right <= innerWidth),
      };
    });
    const ou = `${vue} en ${width} × ${height} : ${JSON.stringify(place)}`;
    assert.ok(place.libre >= 0 && place.dedans, ou);
    assert.ok(
      place.codes.every((part) => part > 0.25),
      `code trop petit, ${ou}`,
    );
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await parcours.capturer(page, vue);
}
