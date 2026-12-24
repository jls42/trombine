// Le mode d'emploi complet, par-dessus le grand écran. C'est la même page que GUIDE.pdf.

import { $ } from '../../commun/dom.mjs';

const GUIDE = '/guide/index.html';

export function ouvrirAide() {
  // Chargé seulement si on le demande, puis gardé : on le retrouve où on l'avait laissé.
  if (!$('livre').src) $('livre').src = GUIDE;
  $('aide').showModal();
}

export function brancherAide() {
  const fermer = () => $('aide').close();
  $('fermer-aide').addEventListener('click', fermer);
  // Un appui dans la page, pour la faire défiler, y emmène le clavier : Échap n'arrivait plus jusqu'ici.
  $('livre').addEventListener('load', () => {
    $('livre').contentWindow.addEventListener('keydown', ({ key }) => key === 'Escape' && fermer());
  });
}
