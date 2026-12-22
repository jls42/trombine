// Les photos de la soirée : celles de l'écran, et celles des invités qui attendent un accord.
//
// Ce qui touche aux deux dossiers passe ici, une opération à la fois. Sans cela, une photo retirée
// pendant qu'on l'accepte ne serait trouvée dans aucun des deux, puis s'afficherait quand même. Les affiches de la
// soirée aussi : elles montrent toutes les photos de l'écran, et disparaissent dès qu'on en retire une.

/** Les opérations attendent leur tour : la suivante part quand la précédente est finie, même en échec. */
class ChacunSonTour {
  #precedente = Promise.resolve();

  faire(operation) {
    const tour = this.#precedente.then(operation);
    this.#precedente = tour.catch(() => {});
    return tour;
  }
}

/** @returns {string | null} la photo reçue pour cette clé d'envoi, où qu'elle soit */
export function trouverEnvoi({ ecran, attente }, cle) {
  return (ecran.inventaire.trouverEnvoi(cle) ?? attente.inventaire.trouverEnvoi(cle))?.id ?? null;
}

/** @returns {Promise<boolean>} faux si la photo n'est dans aucun dossier */
async function retirerPartout({ ecran, attente, affiches }, id) {
  if (!(await ecran.retirer(id))) return attente.retirer(id);
  await affiches?.effacer();
  return true;
}

export class Album {
  #tours = new ChacunSonTour();

  /** @param {{ecran: DossierPhotos, attente: DossierPhotos, affiches?: import('./affiches.mjs').Affiches}} dossiers */
  constructor({ ecran, attente, affiches = null }) {
    this.ecran = ecran;
    this.attente = attente;
    this.affiches = affiches;
  }

  /** La photo d'un invité passe à l'écran. */
  accepter(id) {
    return this.#tours.faire(() => this.attente.confier(id, this.ecran));
  }

  /** @returns {Promise<boolean>} faux si la photo n'est dans aucun dossier : elle n'existe plus */
  retirer(id) {
    return this.#tours.faire(() => retirerPartout(this, id));
  }

  /** @returns {Promise<boolean>} faux si aucune photo n'est arrivée avec cette clé */
  retirerEnvoi(cle) {
    return this.#tours.faire(async () => {
      const id = trouverEnvoi(this, cle);
      return id !== null && retirerPartout(this, id);
    });
  }

  /** Personne n'a validé ces photos d'invités : elles n'ont pas à rester. @returns {Promise<number>} ce qui reste */
  effacerAttente() {
    return this.#tours.faire(() => this.attente.vider());
  }

  /** @returns {Promise<number>} ce qui reste encore dans les deux dossiers */
  toutEffacer() {
    return this.#tours.faire(async () => {
      await this.affiches?.effacer();
      return (await this.attente.vider()) + (await this.ecran.vider());
    });
  }

  /** Reprend l'effacement d'une affiche qu'un autre programme tenait : à chaque lecture de la liste, à son tour. */
  insister() {
    return this.#tours.faire(() => this.affiches?.insister());
  }

  /**
   * Garde l'affiche, si toutes les photos qu'elle montre sont encore à l'écran : une seule retirée pendant qu'elle se
   * faisait, et elle n'est pas gardée. @returns {Promise<string | null>} son nom
   */
  enregistrerAffiche(image, ids) {
    return this.#tours.faire(async () => {
      const presentes = ids.every((id) => this.ecran.inventaire.trouver(id));
      return this.affiches && presentes ? this.affiches.enregistrer(image) : null;
    });
  }
}
