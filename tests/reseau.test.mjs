import assert from 'node:assert/strict';
import { test } from 'node:test';

import { adressesPossibles, classer } from '../lib/reseau.mjs';

const v4 = (address, internal = false) => ({ family: 'IPv4', address, internal });

test('les cartes virtuelles et les adresses inutilisables passent après la vraie carte', () => {
  const adresses = adressesPossibles({
    'vEthernet (WSL (Hyper-V firewall))': [v4('172.24.96.1')],
    'VirtualBox Host-Only Network': [v4('192.168.56.1')],
    'Loopback Pseudo-Interface 1': [v4('127.0.0.1', true)],
    'Ethernet 2': [v4('169.254.10.20')],
    'Wi-Fi': [{ family: 'IPv6', address: 'fe80::1', internal: false }, v4('192.168.43.87')],
  });
  assert.equal(adresses[0].ip, '192.168.43.87');
  assert.deepEqual(adresses.map((a) => a.ip).sort(), ['172.24.96.1', '192.168.43.87', '192.168.56.1']);
});

test('sans réseau, la liste est vide et rien ne casse', () => {
  assert.deepEqual(adressesPossibles({ lo: [v4('127.0.0.1', true)] }), []);
  assert.deepEqual(adressesPossibles({ 'Wi-Fi': undefined }), []);
});

/** Les cartes telles que le QR code les proposerait, la sortie du PC étant connue. */
const ordre = (cartes, sortie) =>
  classer(
    adressesPossibles(Object.fromEntries(Object.entries(cartes).map(([nom, ip]) => [nom, [v4(ip)]]))),
    sortie,
  ).map(({ carte }) => carte);

test('le téléphone arrive par le Wi-Fi : cette carte passe devant un câble ou un VPN', () => {
  const partage = { 'Ethernet 3': '10.8.0.2', Ethernet: '192.168.0.12', 'Wi-Fi 2': '192.168.43.87' };
  assert.deepEqual(ordre(partage, '10.8.0.2'), ['Wi-Fi 2', 'Ethernet 3', 'Ethernet']);
  assert.deepEqual(ordre({ enp7s0: '192.168.0.12', wlp6s0: '10.42.0.7' }, '192.168.0.12')[0], 'wlp6s0');
});

test('sans Wi-Fi, ou avec deux, c’est la carte que le PC prend pour sortir', () => {
  assert.equal(ordre({ 'Ethernet 2': '10.0.0.4', Ethernet: '192.168.0.12' }, '192.168.0.12')[0], 'Ethernet');
  assert.equal(ordre({ 'Wi-Fi': '10.0.0.4', 'Wi-Fi 2': '192.168.43.87' }, '192.168.43.87')[0], 'Wi-Fi 2');
});

test('un téléphone qui partage sa connexion donne l’adresse de son partage, jamais celle de l’opérateur', () => {
  for (const partage of ['ap_br_wlan2', 'swlan0', 'wlan1', 'ap0', 'softap0'])
    for (const operateur of ['rmnet1', 'rmnet_data2', 'v4-rmnet1', 'ccmni1', 'wwan0', 'Cellulaire'])
      assert.deepEqual(
        ordre({ [operateur]: '10.121.7.9', [partage]: '192.168.43.1' }, '10.121.7.9'),
        [partage, operateur],
        `${partage} devant ${operateur}`,
      );
});

test('une carte virtuelle reste dernière, même si le PC sort par elle', () => {
  assert.deepEqual(ordre({ tailscale0: '100.64.0.3', Ethernet: '192.168.0.12' }, '100.64.0.3'), [
    'Ethernet',
    'tailscale0',
  ]);
});
