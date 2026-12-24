// Une soirée avec un invité : il envoie une photo, le téléphone principal la valide, elle s'affiche.
//
//   node tests/essai-invites.mjs <photo.jpg> <dossier de sortie>

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

import { jpeg } from './aides.mjs';
import { Parcours, attendreResultat } from './parcours.mjs';

const [photo, sortie] = process.argv.slice(2);
const parcours = await Parcours.ouvrir({ sortie });
const { soiree } = parcours;
await soiree.regler('invites', true);
await soiree.regler('validation', true);

async function envoyer(page) {
  await parcours.photographier(page, photo);
  await page.click('#envoyer');
  await page.waitForSelector('#retirer:not([hidden])');
}

/** L'en-tête est correct, donc le PC l'accepte. Mais aucun navigateur ne sait lire un JPEG « différentiel ». */
function abimee() {
  const image = jpeg();
  image[image.indexOf(Buffer.from('ffc0', 'hex')) + 1] = 0xc5;
  return image;
}

try {
  const invite = await parcours.telephone({ invite: true });
  assert.equal(await invite.isHidden('#choisir'), true, 'pas de galerie pour un invité');
  await envoyer(invite);
  await attendreResultat(invite, "C'est envoyé ! Ta photo s'affichera une fois validée.");
  await parcours.capturer(invite, 'invite-1-envoyee');
  assert.equal(await invite.isHidden('#garder'), true, 'pas de souvenir sans le réglage');
  assert.equal((await soiree.liste()).photos.length, 0);

  const principal = await parcours.telephone();
  assert.equal(await principal.isHidden('#choisir'), false);
  await parcours.capturer(principal, 'principal-1-accueil');
  await envoyer(principal);
  assert.equal(await principal.isVisible('#envoi .valider'), true, 'annoncé aussi entre deux photos');
  await parcours.capturer(principal, 'principal-1b-envoi');
  await principal.click('#retour');
  await principal.click('#accueil .valider');
  await principal.waitForFunction(() => document.querySelector('#validation-photo').naturalWidth > 0);
  await parcours.capturer(principal, 'principal-2-validation');
  await principal.click('#accepter');
  await principal.waitForSelector('#accueil:not([hidden])');
  await soiree.liste();
  assert.equal((await soiree.liste()).photos.length, 2, 'acceptée, elle passe à l’écran');

  // Une photo abîmée ne bloque pas la file : elle peut seulement être refusée.
  await soiree.envoyer({ corps: abimee(), code: soiree.application.reglages.codeInvite });
  await principal.click('#accueil .valider:not([hidden])', { timeout: 20_000 });
  await principal.waitForSelector('#refuser:not([disabled])');
  assert.equal(await principal.isDisabled('#accepter'), true);
  await principal.click('#refuser');
  await principal.waitForSelector('#accueil:not([hidden])');

  // Un double appui sur « Afficher » n'accepte pas la photo suivante, que personne n'a regardée.
  const avant = (await soiree.liste()).photos.length;
  const image = await fs.readFile(photo);
  for (let i = 0; i < 2; i++)
    await soiree.envoyer({ corps: image, code: soiree.application.reglages.codeInvite });
  await principal.click('#accueil .valider:not([hidden])', { timeout: 20_000 });
  await principal.waitForSelector('#accepter:not([disabled])');
  await principal.dblclick('#accepter', { delay: 60 });
  await principal.waitForTimeout(1500);
  assert.equal((await soiree.liste()).photos.length, avant + 1);
  assert.equal((await soiree.liste()).enAttente, 1);
  await principal.click('#refuser');
  await principal.waitForSelector('#accueil:not([hidden])');

  // Accès fermé : l'invité garde le droit de retirer sa photo, et ce n'est pas un mensonge.
  await soiree.regler('validation', false);
  await envoyer(invite);
  const presentes = (await soiree.liste()).photos.length;
  await soiree.regler('invites', false);
  await invite.click('#retirer');
  await invite.waitForTimeout(900);
  await invite.click('#retirer');
  await invite.waitForSelector('#resultat:text-is("Photo effacée.")');
  assert.equal((await soiree.liste()).photos.length, presentes - 1);
  await soiree.regler('invites', true);

  await soiree.regler('souvenir', true);
  await soiree.regler('galerieInvites', true);
  await invite.reload();
  await invite.waitForSelector('#choisir:not([hidden])');
  await envoyer(invite);
  await invite.waitForSelector('#garder:not([hidden])');
  await parcours.capturer(invite, 'invite-2-souvenir');
  const telechargement = invite.waitForEvent('download');
  await invite.click('#garder');
  const fichier = await (await telechargement).path();
  const octets = await fs.readFile(fichier);
  assert.deepEqual([octets[0], octets[1]], [0xff, 0xd8], 'la photo gardée est un vrai JPEG');
  assert.equal((await soiree.liste()).photos.length, presentes);
} finally {
  await parcours.finir();
}
console.log('bon : invité, validation, souvenir');
