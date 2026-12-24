// La moyenne autour de chaque pixel. Sert à poser le masque sur les contours, et à savoir ce qui est tout près des gens.

/** Moyenne glissante sur une ligne ou une colonne : `pas` sépare deux voisins, `nombre` les compte. */
function lisser(entree, sortie, { debut, pas, nombre, rayon }) {
  let somme = 0;
  let compte = 0;
  for (let i = -rayon; i < nombre; i++) {
    const entrant = i + rayon;
    if (entrant < nombre) {
      somme += entree[debut + entrant * pas];
      compte += 1;
    }
    const sortant = i - rayon - 1;
    if (sortant >= 0) {
      somme -= entree[debut + sortant * pas];
      compte -= 1;
    }
    if (i >= 0) sortie[debut + i * pas] = somme / compte;
  }
}

/** La moyenne autour de chaque pixel, en un temps qui ne dépend pas du rayon. */
export function moyenner(valeurs, { largeur, hauteur }, rayon) {
  const lignes = new Float32Array(valeurs.length);
  const resultat = new Float32Array(valeurs.length);
  for (let y = 0; y < hauteur; y++)
    lisser(valeurs, lignes, { debut: y * largeur, pas: 1, nombre: largeur, rayon });
  for (let x = 0; x < largeur; x++)
    lisser(lignes, resultat, { debut: x, pas: largeur, nombre: hauteur, rayon });
  return resultat;
}
