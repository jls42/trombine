// Une photo qui part passe devant tout ce qui se charge d'avance : le Wi-Fi est pour elle.

const enCours = new Set();

/** @template T @param {Promise<T>} course @returns {Promise<T>} la même */
export function passerDevant(course) {
  const finir = () => enCours.delete(course);
  enCours.add(course);
  course.then(finir, finir);
  return course;
}

/** Quand plus aucune photo n'est en route. */
export const quandLibre = () => Promise.allSettled([...enCours]);
