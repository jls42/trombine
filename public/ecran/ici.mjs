// Où tourne cette page. L'appli Android l'ouvre avec « #photos » : pas de PC, pas de clavier, pas de projecteur.

export const dansLAppli = location.hash === '#photos';

/** Vrai sur la page que l'appli ouvre pour une télé ou un second écran : personne n'y touche. */
export const surUneTele = () => Boolean(globalThis.appliTrombine);

/** Vrai sur la page que l'appli photographie pour une télé « Google Cast », qui ne reçoit que des images : voir SecondEcran.java. */
export const teleEnImages = () => Boolean(globalThis.appliTrombine?.enImages?.());
