// Une photo arrive du téléphone : contrôles, puis rangement.
//
// Chaque envoi porte une clé choisie par le téléphone. Le Wi-Fi peut couper au pire moment, quand la
// photo est là mais que la réponse se perd : la clé permet de renvoyer sans créer de double, et de
// retirer une photo sans savoir si elle est arrivée.

import crypto from 'node:crypto';

import { lireCorps } from '../http/corps.mjs';
import { Refus } from '../http/erreurs.mjs';
import { trouverEnvoi } from './album.mjs';
import { dimensionsDuJpeg } from './dimensions.mjs';
import { jpegComplet } from './format.mjs';

const TAILLE_MAX = 8 * 1024 * 1024; // une photo habillée en pèse moins d'un
const COTE_MAX = 5000;
const RETENUES = 500; // clés gardées en mémoire ; au-delà, la marque du nom de fichier suffit
const RETIREE = 'Photo retirée.';

/** Où sont les visages, envoyé par le téléphone : « x,y,rayon » en parts de l'image. */
function lireCadrage(texte = '') {
  const [x, y, rayon] = texte.split(',').map(Number);
  return [x, y, rayon].every((n) => Number.isFinite(n) && n >= 0 && n <= 1) ? { x, y, rayon } : null;
}

const lireEnvoi = ({ headers }) => ({
  cle: String(headers['x-envoi'] ?? '').slice(0, 64) || crypto.randomUUID(),
  cadre: lireCadrage(headers['x-cadre']),
});

function verifierImage(tampon) {
  const dimensions = jpegComplet(tampon) ? dimensionsDuJpeg(tampon) : null;
  if (!dimensions) throw new Refus(400, 'La photo est arrivée incomplète ou illisible.');
  const { largeur, hauteur } = dimensions;
  if (Math.max(largeur, hauteur) > COTE_MAX) throw new Refus(400, 'Cette image est trop grande.');
}

/** Oublie la plus ancienne quand il y en a trop. Marche pour une Map comme pour un Set. */
function limiter(collection) {
  if (collection.size > RETENUES) collection.delete(collection.keys().next().value);
}

export class Reception {
  #journal;
  #album;
  #arrivees = new Map(); // clé d'envoi -> promesse de l'identifiant de la photo
  #annulees = new Set(); // clés retirées : un envoi encore en route ne doit plus aboutir

  constructor({ journal, album }) {
    this.#journal = journal;
    this.#album = album;
  }

  /**
   * @param dossier où ranger la photo : à l'écran, ou en attente d'un accord
   * @param {() => Refus | null} refuser redit si ce téléphone a toujours le droit d'envoyer : l'envoi a pu durer
   */
  async recevoir(req, dossier, refuser) {
    const tampon = await lireCorps(req, TAILLE_MAX);
    verifierImage(tampon);
    const envoi = lireEnvoi(req);
    if (this.#annulees.has(envoi.cle)) throw new Refus(410, RETIREE);
    const connue = this.#arrivees.get(envoi.cle) ?? trouverEnvoi(this.#album, envoi.cle);
    if (connue) return connue;
    const rangement = this.#ranger(tampon, envoi, { dossier, refuser });
    this.#arrivees.set(envoi.cle, rangement);
    // Un échec n'est pas retenu : le prochain essai doit vraiment réessayer.
    rangement.catch(() => this.#arrivees.delete(envoi.cle));
    limiter(this.#arrivees);
    return rangement;
  }

  /** Arrivée, en route ou jamais partie : la photo de cet envoi ne sera pas sur le PC. */
  annuler(cle) {
    this.#annulees.add(cle);
    this.#arrivees.delete(cle);
    limiter(this.#annulees);
    return this.#album.retirerEnvoi(cle);
  }

  oublier() {
    this.#arrivees.clear();
    this.#annulees.clear();
  }

  async #ranger(tampon, envoi, { dossier, refuser }) {
    const id = await dossier.ajouter(tampon, envoi).catch((error) => {
      this.#journal(`photo non enregistrée : ${error.message}`);
      throw new Refus(500, "Le PC n'a pas pu enregistrer la photo. Le disque est peut-être plein.");
    });
    // « Tout effacer », « Retirer » ou un réglage est passé pendant l'envoi : la photo ne doit pas rester.
    const refus = this.#annulees.has(envoi.cle) ? new Refus(410, RETIREE) : refuser();
    if (refus) {
      await dossier.retirer(id);
      throw refus;
    }
    this.#journal(`photo reçue (${Math.round(tampon.length / 1024)} Ko)`);
    return id;
  }
}
