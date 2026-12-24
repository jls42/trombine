// La page du téléphone : prendre la photo, habiller les gens, l'envoyer à l'écran.
//
// Ce fichier ne fait que brancher les morceaux. Le parcours : entrees.mjs, photo.mjs,
// habillage.mjs, puis envoi/. Le filtre en direct est dans direct/.

import { brancherOnglets } from './choix/onglets.mjs';
import { brancherRangees } from './choix/rangees.mjs';
import { brancherDirect } from './direct/ouvrir.mjs';
import { brancherEntrees } from './entrees.mjs';
import { brancherEnvoi } from './envoi/envoyer.mjs';
import { brancherRattrapage } from './envoi/rattrapage.mjs';
import { brancherFond } from './fond.mjs';
import { brancherGestes } from './gestes.mjs';
import { surveillerLiaison } from './liaison.mjs';
import { brancherFete } from './fete.mjs';
import { brancherMarque } from './marque.mjs';
import { signalerErreurs } from './filet.mjs';
import { brancherPermissions } from './permissions.mjs';
import { brancherPastilles } from './pastilles.mjs';
import { brancherRappel } from './rappel.mjs';
import { brancherReprise } from './reprise.mjs';
import { brancherTaille } from './taille.mjs';
import { brancherThemes } from './themes.mjs';
import { brancherValidation } from './validation/validation.mjs';
import { brancherRetour } from './vues.mjs';

signalerErreurs();
brancherRetour();
brancherReprise();
brancherFond();
brancherRangees();
brancherOnglets();
brancherPastilles();
brancherTaille();
brancherGestes();
brancherEntrees();
brancherEnvoi();
void brancherRattrapage();
brancherDirect();
brancherPermissions();
brancherFete();
brancherRappel();
brancherMarque();
brancherValidation();
brancherThemes();
void surveillerLiaison();

dispatchEvent(new Event('page-prete')); // voir commun/secours.mjs
