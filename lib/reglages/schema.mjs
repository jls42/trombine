// Tous les réglages de la soirée. En ajouter un ici suffit : le PC l'affiche, le contrôle et le garde.
//
//   type 'oui-non'  une case à cocher
//   type 'choix'    une liste, { valeur: texte }
//   type 'texte'    un champ libre, `longueur` au plus
//   type 'logo'     une image du PC. La valeur n'est que sa marque : l'image passe par routes/logo.mjs
//   type 'ecartes'  ce que les téléphones ne proposent pas : voir lib/themes/offre.mjs
//
// « si » le montre seulement quand cet autre réglage est actif, et « fete » seulement pour cette fête-là.

import { FETES, PREMIERE } from '../../public/commun/fetes.mjs';

export const SCHEMA = {
  fete: {
    titre: 'La fête',
    aide: 'Les lieux, les accessoires, les personnages et les titres changent avec elle.',
    type: 'choix',
    choix: Object.fromEntries(Object.entries(FETES).map(([id, { nom }]) => [id, nom])),
    defaut: PREMIERE,
  },
  affichage: {
    titre: 'Sur le grand écran',
    type: 'choix',
    choix: {
      une: 'Les photos une par une',
      mur: 'Un mur de photos',
      sapin: 'Un sapin dont les boules sont les photos',
      globe: 'Une boule à neige',
      melange: 'Un peu de tout',
    },
    defaut: 'melange',
  },
  duree: {
    titre: 'Vitesse du diaporama',
    aide: 'Le temps passé sur une photo. Le mur et le sapin restent trois fois plus longtemps.',
    type: 'choix',
    choix: {
      3: 'Très rapide : 3 secondes',
      5: 'Rapide : 5 secondes',
      8: 'Normale : 8 secondes',
      12: 'Lente : 12 secondes',
      20: 'Très lente : 20 secondes',
    },
    defaut: '8',
  },
  sansPereNoel: {
    titre: 'Sans père Noël',
    aide: 'Si quelqu’un en a peur : il disparaît partout, avec sa barbe et son bonnet rouge. Les lutins restent.',
    type: 'oui-non',
    fete: 'noel',
    defaut: false,
  },
  sansHumains: {
    titre: 'Sans humains ni lutins',
    aide: 'Lutins, fées, reines, marchands, père et mère Noël disparaissent, en vrai comme en dessin. Les animaux, les bonshommes et les poupées restent.',
    type: 'oui-non',
    defaut: false,
  },
  sansAlcool: {
    titre: 'Sans alcool',
    aide: 'Le champagne et les bières du Nouvel An disparaissent des lieux et des décorations.',
    type: 'oui-non',
    fete: 'jour-de-l-an',
    defaut: false,
  },
  minuit: {
    titre: 'Le compte à rebours de minuit',
    aide: 'Le 31 décembre, la dernière minute s’affiche en grand, puis « Bonne année » pendant une minute. Les photos reviennent ensuite.',
    type: 'oui-non',
    fete: 'jour-de-l-an',
    defaut: true,
  },
  style: {
    titre: 'Les images',
    aide: 'Comme en vrai, elles ressemblent à des photos. En dessin, à un livre illustré.',
    type: 'choix',
    choix: { vrai: 'Comme en vrai', dessin: 'En dessin', tout: 'Les deux' },
    defaut: 'vrai',
  },
  ecartes: {
    titre: 'Ce que les téléphones proposent',
    aide: 'Les fonds, les accessoires et les décorations : décoche ceux dont tu ne veux pas.',
    type: 'ecartes',
    defaut: [],
  },
  invites: {
    titre: 'Les invités prennent aussi des photos',
    aide: 'Un code s’affiche à l’écran : chacun le scanne avec son propre téléphone.',
    type: 'oui-non',
    defaut: false,
  },
  validation: {
    titre: 'Valider les photos des invités avant de les afficher',
    aide: 'Pour modérer : chacune attend ton accord, sur le téléphone principal. Sinon, elles passent tout de suite.',
    type: 'oui-non',
    defaut: false,
    si: 'invites',
  },
  galerieInvites: {
    titre: 'Les invités peuvent envoyer une photo déjà prise',
    aide: 'Sinon, seulement une photo prise sur le moment.',
    type: 'oui-non',
    defaut: false,
    si: 'invites',
  },
  souvenir: {
    titre: 'Chacun peut garder sa photo sur son téléphone',
    aide: 'À voir d’abord avec la structure : d’autres personnes peuvent être sur la photo.',
    type: 'oui-non',
    defaut: false,
  },
  message: {
    titre: 'Le petit mot en bas des photos',
    type: 'texte',
    longueur: 28,
    defaut: FETES[PREMIERE].souhait,
  },
  logo: {
    titre: 'Un logo en bas des photos',
    aide: 'En petit, dans un coin. L’image reste sur ce PC.',
    type: 'logo',
    defaut: null,
  },
  wifiNom: {
    titre: 'Nom du Wi-Fi des invités',
    aide: 'Facultatif : un second code permet alors de s’y connecter sans rien taper.',
    type: 'texte',
    longueur: 32,
    defaut: '',
    si: 'invites',
  },
  wifiCle: {
    titre: 'Mot de passe de ce Wi-Fi',
    type: 'texte',
    longueur: 63,
    defaut: '',
    si: 'invites',
  },
};

const ELEMENT = /^[a-z0-9/-]{1,140}$/; // voir lib/themes/cles.mjs
const ELEMENTS_MAX = 500;

const CONTROLES = {
  'oui-non': (valeur) => typeof valeur === 'boolean',
  logo: (valeur) => valeur === null || (typeof valeur === 'string' && /^[0-9a-f]{12}$/.test(valeur)),
  ecartes: (valeur) =>
    Array.isArray(valeur) &&
    valeur.length <= ELEMENTS_MAX &&
    valeur.every((element) => typeof element === 'string' && ELEMENT.test(element)),
  choix: (valeur, { choix }) => typeof valeur === 'string' && Object.hasOwn(choix, valeur),
  // Pas de caractère de contrôle. Les « invisibles » utiles, qui composent certains emojis, sont permis.
  texte: (valeur, { longueur }) =>
    typeof valeur === 'string' && valeur.length <= longueur && !/[\p{Cc}\p{Cs}\p{Co}]/u.test(valeur),
};

export const valeurPermise = (cle, valeur) =>
  Object.hasOwn(SCHEMA, cle) && CONTROLES[SCHEMA[cle].type](valeur, SCHEMA[cle]);

/** Ne garde que les réglages connus et valables ; complète avec les valeurs d'origine. */
export const completer = (valeurs = {}) =>
  Object.fromEntries(
    Object.entries(SCHEMA).map(([cle, { defaut }]) => [
      cle,
      valeurPermise(cle, valeurs?.[cle]) ? valeurs[cle] : defaut,
    ]),
  );
