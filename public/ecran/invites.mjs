// Le coin des invités : un code pour prendre une photo avec son propre téléphone, et un autre,
// facultatif, pour rejoindre le Wi-Fi.

import { $ } from '../commun/dom.mjs';

import { ecouter, etat, prevenir } from './etat.mjs';
import { lire } from './pc.mjs';
import { dessinerQR, texteWifi } from './qr.mjs';

const INTERVALLE = 5000;

let affiche = ''; // les codes montrés, vide si le coin est fermé

/** Le Wi-Fi à rejoindre : celui que crée ce PC, sinon celui des réglages. Aucun si tout passe par Internet. */
function wifiDesInvites({ voie, wifi }) {
  const { wifiNom: nom, wifiCle: cle } = etat.reglages;
  if (wifi) return wifi;
  return nom && voie !== 'internet' ? { nom, cle } : null;
}

/** Sans adresse, le temps qu'un tunnel revienne par exemple, un vieux code ne mènerait nulle part. */
function montrer({ invites, ...adresse }) {
  const wifi = invites ? wifiDesInvites(adresse) : null;
  $('etape-wifi').hidden = !wifi;
  $('qr-invites').hidden = !invites;
  const etape = wifi ? '2. ' : '';
  $('etape-photo').textContent = invites ? `${etape}Scanne et prends ta photo` : 'Un instant…';
  if (wifi) dessinerQR($('qr-wifi'), texteWifi(wifi.nom, wifi.cle));
  if (invites) dessinerQR($('qr-invites'), invites);
}

/** Une fois les codes dessinés, et seulement s'ils changent : l'appli envoie alors une nouvelle image à la télé. */
function signaler(codes) {
  if (codes === affiche) return;
  affiche = codes;
  prevenir('invites');
}

async function actualiser() {
  const visible = Boolean(etat.reglages.invites) && !etat.qrDemande;
  document.body.classList.toggle('avec-invites', visible);
  $('invites').hidden = !visible;
  const adresse = visible && (await lire('adresse').catch(() => null));
  // Le programme redémarre ? On garde ce qui est affiché : le prochain passage corrigera.
  if (visible && !adresse) return;
  if (adresse) montrer(adresse);
  signaler(adresse ? JSON.stringify([adresse.invites, wifiDesInvites(adresse)]) : '');
}

export function brancherInvites() {
  ecouter('vue', actualiser);
  // Le réglage vient de changer : inutile d'attendre le prochain passage.
  ecouter('reglages', actualiser);
  setInterval(actualiser, INTERVALLE);
}
