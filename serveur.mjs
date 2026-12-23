// Trombine : le PC reçoit les photos du téléphone et les montre en diaporama.
//
//   node serveur.mjs      où ranger la soirée, et sur quel port : voir lib/lancement.mjs
//
// Le programme n'appelle jamais Internet, et interdit aux pages de le faire. Lancé par gardien.mjs, il est enfermé :
// il n'a accès qu'à ses fichiers. Lancé seul, il marche aussi, mais sans le Wi-Fi du PC ni le tunnel.

import { creerApplication } from './lib/application.mjs';
import { creerJournal, ouvrirPorts, resister } from './lib/demarrage.mjs';
import { lienAvecLeGardien } from './lib/gardien/lien.mjs';
import { lireLancement } from './lib/lancement.mjs';

const FINI = 3; // on l'a quitté depuis l'écran
const PRIS = 4; // son port est pris : gardien.mjs insiste un peu, puis renonce
const { dossier, port, voie, reseau, cle } = await lireLancement(import.meta.dirname);
const journal = creerJournal(dossier);

async function demarrer() {
  const gardien = lienAvecLeGardien();
  const quitter = () => process.exit(FINI);
  const application = await creerApplication({ dossier, journal, quitter, gardien, reseau, cle });
  gardien?.ecouter((nouvelle) => application.voies.recevoir(nouvelle));
  await ouvrirPorts(application, { dossier, port, reseau });
  await application.reglages.garder();
  resister(journal);
  application.comprimer().catch((error) => journal(`compression impossible : ${error.message}`));
  // Le code secret ne va pas dans le journal : seule l'adresse du PC aide au dépannage.
  const { url, carte } = await application.liaison.adresse();
  const acces = url ? `${new URL(url).host} (${carte})` : 'absent, ou à autoriser';
  const { themes, fonds } = application.catalogue;
  const contenu = `${themes.length} thème(s), ${fonds.length} fond(s)`;
  journal(`prêt : écran http://localhost:${application.ports.http}/ecran, réseau ${acces}, ${contenu}`);
  application.voies.reprendre(voie);
}

try {
  await demarrer();
} catch (error) {
  const pris = error.code === 'EADDRINUSE';
  journal(
    pris
      ? `le programme tourne déjà, ou un autre programme occupe le port ${error.port}`
      : `démarrage impossible : ${error.stack}`,
  );
  process.exit(pris ? PRIS : 1);
}
