// La boucle du direct : une image de la caméra, les visages, le dessin, et on recommence.

import { chargerDetecteur } from '../../moteur/visages/detecteur.mjs';

import { etat } from '../etat.mjs';
import { signaler } from '../pc.mjs';
import { copierImage } from './camera.mjs';
import { dessinerScene, preparerScene } from './scene.mjs';
import { Suivi } from './suivi.mjs';
import { vetir } from './vetir.mjs';

const REPOS = 1.2; // pause après une détection, en fois sa durée : l'image reste fluide sur un téléphone lent
const MESURES = 60;

export class Boucle {
  poses = [];
  detecteur = null;
  #video;
  #arriere;
  #scene = null;
  #suivi = null;
  #active = true;
  #prochaine = 0;
  #durees = [];

  constructor(video, arriere) {
    this.#video = video;
    this.#arriere = arriere;
    chargerDetecteur().then(
      (detecteur) => {
        this.detecteur = detecteur;
      },
      (error) => signaler(`détection en panne (direct) : ${error?.message ?? error}`),
    );
    requestAnimationFrame(() => this.#tourner());
  }

  arreter() {
    this.#active = false;
  }

  /** Largeur de l'image sur laquelle les poses sont mesurées. */
  get largeur() {
    return this.#scene?.toile.width ?? 0;
  }

  #tourner() {
    if (!this.#active) return;
    if (this.#video.readyState >= 2 && this.#video.videoWidth > 0) this.#image();
    requestAnimationFrame(() => this.#tourner());
  }

  #image() {
    const { videoWidth, videoHeight } = this.#video;
    if (this.#scene?.couchee !== videoWidth > videoHeight || this.#autreDecor()) this.#recommencer();
    copierImage(this.#video, this.#scene.toile, { miroir: !this.#arriere });
    if (this.detecteur && performance.now() >= this.#prochaine) this.#suivre();
    dessinerScene(this.#scene, this.poses);
  }

  /** Un autre thème, ou une image du même, perdue en route, qui vient d'arriver. */
  #autreDecor() {
    const { images, combien } = this.#scene;
    return images !== etat.images || combien !== etat.images.size;
  }

  #recommencer() {
    this.#scene = preparerScene(this.#video);
    this.#suivi = null;
    this.poses = [];
  }

  #suivre() {
    const debut = performance.now();
    const { toile, petite } = this.#scene;
    this.#suivi ??= new Suivi(this.detecteur);
    petite.getContext('2d').drawImage(toile, 0, 0, petite.width, petite.height);
    this.poses = this.#suivi.actualiser(toile, petite, debut);
    vetir(this.poses);
    const duree = performance.now() - debut;
    this.#prochaine = debut + duree * REPOS;
    if (this.#durees.push(duree) !== MESURES) return;
    const moyenne = Math.round(this.#durees.reduce((total, d) => total + d, 0) / MESURES);
    signaler(`direct : ${moyenne} ms par détection, ${toile.width}×${toile.height}`);
  }
}
