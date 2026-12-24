// Trouve l'adresse que le téléphone doit joindre, celle du QR code.

import dgram from 'node:dgram';
import os from 'node:os';

// Cartes réseau qui n'existent que dans ce PC, ou qui mènent à l'opérateur : un téléphone ne peut pas les joindre.
const MOTS_VIRTUELS = [
  'vethernet',
  'virtualbox',
  'vboxnet',
  'vmware',
  'vmnet',
  'wsl',
  'hyper-v',
  'docker',
  'virbr',
  'tailscale',
  'zerotier',
  'wireguard',
  'nordlynx',
  'hamachi',
  'openvpn',
  'loopback',
  'bluetooth',
  'rmnet', // Android, comme « ccmni » : la 4G et la 5G
  'ccmni',
  'cellul', // Windows : « Cellulaire »
];
const DEBUTS_VIRTUELS = ['br-', 'veth', 'zt', 'wg', 'tun', 'tap', 'wwan', 'wwp'];
// « Wi-Fi 2 » sous Windows, « wlp6s0 » sous Linux ; « ap_br_wlan2 », « swlan0 » : un téléphone qui partage sa connexion.
const SANS_FIL = /^(wi-?fi|wl|swlan|(soft)?ap[_\d])/i;

function estVirtuelle(carte) {
  const nom = carte.toLowerCase();
  return (
    MOTS_VIRTUELS.some((mot) => nom.includes(mot)) || DEBUTS_VIRTUELS.some((debut) => nom.startsWith(debut))
  );
}

/** Adresses IPv4 du PC où un téléphone pourrait le joindre. Les cartes virtuelles passent en dernier. */
export function adressesPossibles(interfaces = os.networkInterfaces()) {
  const trouvees = [];
  for (const [carte, adresses] of Object.entries(interfaces)) {
    for (const { family, internal, address } of adresses ?? []) {
      if (family !== 'IPv4' || internal || address.startsWith('169.254.')) continue;
      trouvees.push({ ip: address, carte, virtuelle: estVirtuelle(carte) });
    }
  }
  return trouvees.sort((a, b) => Number(a.virtuelle) - Number(b.virtuelle));
}

/**
 * Adresse de la carte qui porte la passerelle : celle du partage de connexion, ou de la box.
 * « Connecter » une socket UDP fait choisir la route au système sans envoyer un
 * seul paquet : cela marche aussi sans Internet. 192.0.2.1 est réservée à la
 * documentation et ne correspond à aucune machine.
 */
function adresseDeSortie() {
  return new Promise((resoudre) => {
    const socket = dgram.createSocket('udp4');
    const finir = (ip) => {
      socket.close();
      resoudre(ip);
    };
    socket.once('error', () => finir(null));
    socket.connect(9, '192.0.2.1', () => finir(socket.address().address));
  });
}

/**
 * Un téléphone arrive par les ondes : la carte Wi-Fi passe devant un câble ou un VPN, même quand c'est eux que le PC
 * prend pour sortir. Sinon, avec un câble branché et le partage de connexion du téléphone, le code ne mènerait nulle part.
 * @param {string | null} sortie l'adresse que le PC prend pour sortir
 */
export function classer(possibles, sortie) {
  const chances = ({ ip, carte, virtuelle }) =>
    virtuelle ? 0 : 1 + 2 * Number(SANS_FIL.test(carte)) + Number(ip === sortie);
  return [...possibles].sort((a, b) => chances(b) - chances(a));
}

/** Toutes les adresses possibles, la plus probable en premier. */
export async function adressesTriees() {
  return classer(adressesPossibles(), await adresseDeSortie().catch(() => null));
}
