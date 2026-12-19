// Parler au programme, qui tourne sur ce même PC.

const DELAI = 5000;
export const ENTETE = { 'X-Trombine': 'ecran' }; // prouve qu'une action vient bien de cette page

/** Une demande au programme, et sa réponse : vers('liste')({ cache: 'no-store' }). */
const vers = (chemin) => async (options) => (await fetch(`/api/ecran/${chemin}`, options)).json();

export const lire = (chemin) => vers(chemin)({ cache: 'no-store', signal: AbortSignal.timeout(DELAI) });

export const agir = (chemin, { method = 'POST', corps } = {}) =>
  vers(chemin)({ method, headers: ENTETE, body: corps && JSON.stringify(corps) });

/** @param {Blob} image un PNG. @returns les réglages à jour */
export const envoyerLogo = (image) =>
  vers('logo')({ method: 'POST', headers: { ...ENTETE, 'Content-Type': image.type }, body: image });

export const retirerLogo = () => agir('logo', { method: 'DELETE' });
