// La vue d'envoi : de « Envoyer à l'écran » à « C'est envoyé ! ».

import { $, imagePeinte } from '../../commun/dom.mjs';

import { cameraPossible } from '../direct/camera.mjs';
import { ecouter, etat } from '../etat.mjs';
import { oublierPhoto } from '../retouche.mjs';
import { verifierLiaison } from '../liaison.mjs';
import { signaler } from '../pc.mjs';
import { peutGarder } from '../permissions.mjs';
import { arriver } from '../voyage.mjs';
import { accueillir, montrer } from '../vues.mjs';
import { demanderDeuxFois } from './bouton-retirer.mjs';
import { Refus, poster } from './poster.mjs';
import { preparerEnvoi } from './preparer.mjs';
import { mettreEnAttente, noterReponse, retirerPhoto } from './suivi.mjs';

const BOUTONS = ['reessayer', 'suivante', 'retirer', 'direct-suivant', 'garder'];
const APRES = ['suivante', 'direct-suivant'];
let courant = null; // l'envoi que montre la vue

function afficher(texte, boutons) {
  $('resultat').textContent = texte;
  $('resultat').classList.toggle('long', texte.length > 30);
  for (const id of BOUTONS) $(id).hidden = !boutons.includes(id);
  if (!cameraPossible()) $('direct-suivant').hidden = true;
  if (!peutGarder({ sansReponse: boutons.includes('reessayer') })) $('garder').hidden = true;
}

/** Une photo partie en retard, depuis la file d'attente, met aussi la vue à jour. */
function afficherArrivee({ cle, enAttente }) {
  if (cle !== courant?.cle) return;
  // Sans promettre quand : derrière d'autres, ou pendant une pause, elle attend parfois plus d'une minute.
  const suite = enAttente ? "Ta photo s'affichera une fois validée." : "Elle passera à l'écran.";
  afficher(`C'est envoyé ! ${suite}`, [...APRES, 'retirer', 'garder']);
}

async function envoyer(envoi) {
  afficher('Envoi…', []);
  // D'abord dans le téléphone : Android peut fermer la page avant la réponse.
  if (!(await mettreEnAttente(envoi))) {
    afficher('Photo retirée depuis une autre page.', APRES);
    return;
  }
  try {
    noterReponse(envoi, await poster(envoi));
  } catch (error) {
    const definitif = error instanceof Refus;
    if (definitif) noterReponse(envoi, null);
    if (envoi !== courant) return; // la vue montre déjà une autre photo
    afficher(error.message, definitif ? APRES : ['reessayer', ...APRES, 'garder', 'retirer']);
    void verifierLiaison();
  }
}

async function preparerEtEnvoyer() {
  if (!etat.source) return;
  // Nouveau numéro : une recherche de visages encore en route ne doit plus rien changer.
  Object.assign(etat, { numero: etat.numero + 1, enRetouche: false });
  courant = null;
  $('vignette').removeAttribute('src');
  // On quitte la retouche avant de préparer l'image : impossible de toucher « Refaire » entre-temps.
  afficher('Envoi…', []);
  montrer('envoi');
  await imagePeinte();
  await arriver();
  try {
    courant = await preparerEnvoi();
  } catch (error) {
    signaler(`export impossible : ${error}`);
    etat.enRetouche = true;
    montrer('retouche');
    $('aide-retouche').textContent = "La photo n'a pas pu être préparée. Réessaie.";
    return;
  }
  oublierPhoto(); // elle est partie : « Envoyer » ne doit plus pouvoir la reprendre
  $('vignette').src = courant.adresse;
  $('garder').href = courant.adresse;
  await envoyer(courant);
}

export function brancherEnvoi() {
  $('envoyer').addEventListener('click', preparerEtEnvoyer);
  $('reessayer').addEventListener('click', () => envoyer(courant));
  $('retour').addEventListener('click', () => accueillir());
  const remettre = demanderDeuxFois($('retirer'), async () => {
    const envoi = courant;
    const { numero } = etat;
    courant = null;
    $('vignette').removeAttribute('src');
    afficher('Effacement…', []);
    const fait = await retirerPhoto(envoi);
    if (numero !== etat.numero) return; // une autre photo a pris la place
    afficher(fait ? 'Photo effacée.' : 'Elle sera effacée dès que la liaison revient.', APRES);
  });
  ecouter('vue', remettre); // touché une fois pour une photo, il ne reste pas armé pour la suivante
  ecouter('arrivee', afficherArrivee);
  ecouter('progres', ({ cle, part }) => {
    // « Réessayer » est là : la vue dit pourquoi ça a raté. Le téléphone renvoie en tâche de fond, sans effacer cette raison.
    if (cle === courant?.cle && $('reessayer').hidden)
      $('resultat').textContent = part < 1 ? `Envoi… ${Math.round(part * 100)} %` : 'Elle arrive…';
  });
}
