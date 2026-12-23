// Dessine les pancartes à poser sur les photos : le texte est toujours juste, et l'on en change sans générateur d'images.
//
//   node outils/pancartes.mjs                      toutes, puis sources/accessoires/finition.py et sources/vignettes.py
//   node outils/pancartes.mjs ardoise-star         celle-là seulement

import fs from 'node:fs/promises';
import path from 'node:path';

import { chromium } from 'playwright-core';

import { enSuite } from '../public/commun/suite.mjs';
import { enWebp } from './en-webp.mjs';

const RACINE = path.join(import.meta.dirname, '..');
const SORTIE = path.join(RACINE, 'sources', 'accessoires');
const POLICE = path.join(RACINE, 'public', 'vendor', 'polices', 'carter-one-latin.woff2');

const NUIT = { fond: ['#1d2f5c', '#0f1b3a'], bord: ['#ffe9a8', '#c8912b'], encre: '#ffdf8a' };
const OR = { fond: ['#ffe08a', '#e0a52f'], bord: ['#14213d', '#14213d'], encre: '#14213d' };
const CREME = { fond: ['#fffaf0', '#f3e4c4'], bord: ['#e3b04b', '#b67c1e'], encre: '#8a2432' };
const LAGON = { fond: ['#1fa7a0', '#0d6f73'], bord: ['#fff3cf', '#e9c46a'], encre: '#fff6dc' };

/** Une ou deux lignes, et les couleurs. Les noms des fichiers sont ceux de sources/accessoires/images.json. */
const PANCARTES = {
  'pancarte-bonne-annee': { lignes: ['Bonne', 'année !'], couleurs: NUIT },
  'pancarte-bonne-sante': { lignes: ['Et surtout,', 'la santé !'], couleurs: CREME },
  'pancarte-bisous': { lignes: ['Bisous !'], couleurs: OR },
  'pancarte-chenille': { lignes: ['En avant', 'la chenille !'], couleurs: LAGON },
  'pancarte-minuit': { lignes: ['Minuit,', 'déjà ?'], couleurs: OR },
  'pancarte-coupe': { lignes: ['Encore', 'une coupe !'], couleurs: NUIT },
};

/** À porter au cou, une par personne : des bonnes résolutions qui font plaisir à lire, et qui ne vexent personne. */
const ARDOISES = {
  'ardoise-rire': ['Rire', 'tous les jours'],
  'ardoise-calins': ['Encore plus', 'de câlins'],
  'ardoise-chocolat': ['Encore plus', 'de chocolat'],
  'ardoise-formidable': ['Rester', 'formidable'],
  'ardoise-star': ['Devenir', 'une star'],
  'ardoise-panda': ['Adopter', 'un panda'],
  'ardoise-lune': ['Partir', 'sur la Lune'],
  'ardoise-aventure': ['Dire oui', 'à l’aventure'],
  'ardoise-monde': ['Faire le tour', 'du monde'],
  'ardoise-feve': ['Trouver', 'la fève'],
  'ardoise-soleil': ['Buller', 'au soleil'],
  'ardoise-etoiles': ['Décrocher', 'les étoiles'],
};

const LARGEUR = 1000;
const LIGNE = 190; // hauteur d'une ligne
const ETOILE = 'M0-30 8-9 30-8 13 6 19 28 0 15-19 28-13 6-30-8-8-9z';

const degrade = (nom, [haut, bas]) =>
  `<linearGradient id="${nom}" x2="0" y2="1"><stop stop-color="${haut}"/><stop offset="1" stop-color="${bas}"/></linearGradient>`;

function dessin({ lignes, couleurs: { fond, bord, encre } }) {
  const planche = lignes.length * LIGNE + 150;
  const hauteur = planche + 260;
  const milieu = LARGEUR / 2;
  const textes = lignes.map(
    (ligne, i) => `<text x="${milieu}" y="${215 + i * LIGNE}" textLength="${Math.min(700, ligne.length * 82)}"
      lengthAdjust="spacingAndGlyphs" text-anchor="middle" font-size="168">${ligne}</text>`,
  );
  const etoiles = [
    [96, 92],
    [LARGEUR - 96, 92],
    [96, planche - 72],
    [LARGEUR - 96, planche - 72],
  ].map(([x, y]) => `<path d="${ETOILE}" transform="translate(${x} ${y})"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${LARGEUR}" height="${hauteur}">
    <defs>${degrade('fond', fond)}${degrade('bord', bord)}${degrade('bois', ['#b98146', '#8a5a2b'])}</defs>
    <rect x="${milieu - 26}" y="${planche - 40}" width="52" height="290" rx="22" fill="url(#bois)"/>
    <rect x="18" y="18" width="${LARGEUR - 36}" height="${planche - 18}" rx="64" fill="url(#fond)" stroke="url(#bord)" stroke-width="24"/>
    <g fill="${encre}" font-family="Carter">${textes.join('')}${etoiles.join('')}</g></svg>`;
}

/** Une craie n'est jamais pleine : on voit l'ardoise au travers. */
const CRAIE = `<filter id="craie" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="7" result="grain"/>
    <feColorMatrix in="grain" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.4 2.75" result="trous"/>
    <feComposite in="SourceGraphic" in2="trous" operator="in"/></filter>`;

/** Pendue à une ficelle, dont les deux bouts passent derrière le cou. */
function ardoise(lignes) {
  const milieu = LARGEUR / 2;
  const textes = lignes.map((ligne, i) => {
    const serre = ligne.length > 9 ? 'textLength="790" lengthAdjust="spacingAndGlyphs"' : '';
    return `<text x="${milieu}" y="${545 + i * 172}" ${serre} text-anchor="middle" font-size="152">${ligne}</text>`;
  });
  const ficelle = `<path d="M300 14 146 268M700 14 854 268"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${LARGEUR}" height="816">
    <defs>${degrade('bois', ['#c99a5b', '#94642f'])}${degrade('pierre', ['#33433f', '#1d2927'])}${CRAIE}</defs>
    <g fill="none" stroke-linecap="round"><g stroke="#6d5430" stroke-width="20">${ficelle}</g>
      <g stroke="#e6d2a6" stroke-width="12">${ficelle}</g></g>
    <rect x="14" y="246" width="972" height="556" rx="46" fill="url(#bois)" stroke="#6d4720" stroke-width="6"/>
    <rect x="58" y="290" width="884" height="468" rx="20" fill="url(#pierre)" stroke="#5f3f1d" stroke-width="6"/>
    <g fill="#fff" font-family="Carter" filter="url(#craie)">
      <text x="${milieu}" y="386" text-anchor="middle" font-size="84" fill="#ffd978">Ma résolution</text>${textes.join('')}</g>
    <g fill="#e6d2a6" stroke="#6d5430" stroke-width="5"><circle cx="146" cy="268" r="15"/><circle cx="854" cy="268" r="15"/></g></svg>`;
}

const dessins = new Map([
  ...Object.entries(PANCARTES).map(([nom, pancarte]) => [nom, () => dessin(pancarte)]),
  ...Object.entries(ARDOISES).map(([nom, lignes]) => [nom, () => ardoise(lignes)]),
]);
const voulues = process.argv.slice(2);

const police = await fs.readFile(POLICE, 'base64');
const navigateur = await chromium.launch({ channel: 'chrome' });
const page = await navigateur.newPage({ viewport: { width: LARGEUR, height: 1000 } });
const choix = [...dessins].filter(([nom]) => voulues.length === 0 || voulues.includes(nom));
await enSuite(choix, async ([nom, dessiner]) => {
  await page.setContent(`<style>@font-face{font-family:Carter;src:url(data:font/woff2;base64,${police})}
    body{margin:0}svg{display:block}</style>${dessiner()}`);
  await page.evaluate(() => document.fonts.ready);
  const png = await page.locator('svg').screenshot({ omitBackground: true });
  await fs.writeFile(path.join(SORTIE, `${nom}.webp`), await enWebp(page, png, 0.95));
});
await navigateur.close();
