// Dirige chaque demande : l'écran (ce PC seulement), le téléphone (avec son code), ou un simple fichier.

import { presenteLaCle } from './acces.mjs';
import { Refus, introuvable } from './http/erreurs.mjs';
import { rediriger, repondre } from './http/reponses.mjs';
import { trouverRoute } from './http/routeur.mjs';
import { vientDeCePC } from './provenance.mjs';
import { ROUTES_ECRAN } from './routes/ecran.mjs';
import { demandeTelephone, servirTelephone } from './telephone.mjs';

const POUR_ECRAN = /^\/(?:$|ecran$|api\/ecran\/|photos\/)/;

function cheminDemande(req) {
  try {
    return decodeURIComponent(new URL(req.url, 'https://pc').pathname);
  } catch {
    throw new Refus(400, 'Adresse illisible.');
  }
}

function servirEcran(demande, chemin) {
  const { req, res, cle } = demande;
  const permis = vientDeCePC(req) && presenteLaCle(req, cle);
  if (!permis) throw new Refus(403, 'Scanne le QR code affiché sur l’écran du PC.');
  if (chemin === '/') return rediriger(res, '/ecran');
  const { action, parametres } = trouverRoute(ROUTES_ECRAN, req.method, chemin);
  return action({ ...demande, parametres });
}

export async function aiguiller(demande) {
  const { req, res, pages, themesPublics } = demande;
  const chemin = cheminDemande(req);
  if (chemin === '/sante') return repondre(res, 200, 'trombine');
  if (POUR_ECRAN.test(chemin)) return servirEcran(demande, chemin);
  const telephone = demandeTelephone(chemin);
  if (telephone) return servirTelephone(demande, telephone);
  if (req.method !== 'GET') throw introuvable();
  if (chemin.startsWith('/themes/')) return themesPublics.servir(req, res, chemin.slice(8));
  return pages.servir(req, res, chemin.slice(1));
}
