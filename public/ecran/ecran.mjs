// Le grand écran : QR code, puis photos.
//
// Ce fichier ne fait que brancher les morceaux. La liste arrive par liste.mjs, programme.mjs décide
// quoi montrer, regie.mjs quand, et scenes/ comment.

import { reconnaitreLAppli } from './appli.mjs';
import { brancherBarre } from './barre.mjs';
import { brancherCommandes } from './commandes.mjs';
import { brancherInvites } from './invites.mjs';
import { suivreLaListe } from './liste.mjs';
import { brancherLogo } from './logo.mjs';
import { brancherFete } from './fete.mjs';
import { brancherMinuit } from './minuit.mjs';
import { faireNeiger } from './neige.mjs';
import { brancherFin } from './panneaux/fin.mjs';
import { brancherReglages } from './panneaux/reglages.mjs';
import { brancherRappel } from './rappel.mjs';
import { brancherRegie } from './regie.mjs';
import { brancherRelier } from './relier/relier.mjs';
import { reconnaitreLaTele } from './tele-recue.mjs';
import { brancherTele } from './tele.mjs';
import { garderAllume } from './veille.mjs';
import { brancherVerrou } from './verrou.mjs';
import { brancherVues } from './vues.mjs';

faireNeiger();
void garderAllume();
brancherVues();
brancherTele();
reconnaitreLaTele();
brancherRegie();
brancherMinuit();
brancherCommandes();
brancherBarre();
brancherVerrou();
brancherInvites();
brancherLogo();
brancherFin();
brancherReglages();
await suivreLaListe();
brancherFete();
brancherRappel();
await brancherRelier();
reconnaitreLAppli();

dispatchEvent(new Event('page-prete')); // voir commun/secours.mjs
