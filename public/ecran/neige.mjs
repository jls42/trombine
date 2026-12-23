// La neige lente derrière les photos, et les paillettes d'or de la bonne année. Immobiles si la personne a demandé moins
// d'animations.

import { $ } from '../commun/dom.mjs';
import { auHasard } from '../commun/hasard.mjs';

const NOMBRE = 60;
const MODELE = 48; // côté du flocon modèle, en pixels
const immobile = matchMedia('(prefers-reduced-motion: reduce)');
// Cachée ou transparente, une toile ne coûte rien : les paillettes attendent minuit toute l'année.
const VISIBLE = { opacityProperty: true, visibilityProperty: true };

/** Un flocon aux bords doux, dessiné une fois et recopié : un simple rond passerait pour une poussière. */
function dessinerModele(teinte) {
  const flocon = new OffscreenCanvas(MODELE, MODELE);
  const pinceau = flocon.getContext('2d');
  const milieu = MODELE / 2;
  const flou = pinceau.createRadialGradient(milieu, milieu, 0, milieu, milieu, milieu);
  flou.addColorStop(0, `rgb(${teinte} / 0.75)`);
  flou.addColorStop(0.35, `rgb(${teinte} / 0.4)`);
  flou.addColorStop(1, `rgb(${teinte} / 0)`);
  pinceau.fillStyle = flou;
  pinceau.fillRect(0, 0, MODELE, MODELE);
  return flocon;
}

const semer = () =>
  Array.from({ length: NOMBRE }, () => ({
    x: auHasard(),
    y: auHasard(),
    taille: 5 + auHasard() ** 2 * 17,
    vitesse: 0.008 + auHasard() * 0.016, // hauteurs d'écran par seconde
    phase: auHasard() * 7,
  }));

class Chute {
  #toile;
  #ctx;
  #modele;
  #flocons = semer();
  #instant = performance.now();

  constructor(toile, teinte) {
    this.#toile = toile;
    this.#ctx = toile.getContext('2d');
    this.#modele = dessinerModele(teinte);
    addEventListener('resize', () => this.#redimensionner());
    this.#redimensionner();
    requestAnimationFrame((maintenant) => this.#tomber(maintenant));
  }

  #redimensionner() {
    Object.assign(this.#toile, { width: innerWidth, height: innerHeight });
  }

  #tomber(maintenant) {
    const secondes = Math.min(0.1, (maintenant - this.#instant) / 1000);
    this.#instant = maintenant;
    if (this.#toile.checkVisibility(VISIBLE)) this.#dessiner(secondes, maintenant);
    requestAnimationFrame((suivant) => this.#tomber(suivant));
  }

  #dessiner(secondes, maintenant) {
    const { width, height } = this.#toile;
    this.#ctx.clearRect(0, 0, width, height);
    for (const flocon of this.#flocons) {
      if (!immobile.matches) flocon.y = (flocon.y + flocon.vitesse * secondes) % 1.02;
      const x = flocon.x + Math.sin(maintenant / 5000 + flocon.phase) * 0.008;
      const { taille } = flocon;
      this.#ctx.drawImage(
        this.#modele,
        x * width - taille / 2,
        flocon.y * height - taille / 2,
        taille,
        taille,
      );
    }
  }
}

/** @param {string} teinte « rouge vert bleu », de 0 à 255 */
export const faireTomber = (toile, teinte = '255 255 255') => new Chute(toile, teinte);

export const faireNeiger = () => faireTomber($('neige'));
