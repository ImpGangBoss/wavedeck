import type { Catalogue } from '..'

/** Що каже сповіщення. */
export const notify: Catalogue['notify'] = {
  doneAfter: took => `Claude завершив за ${took}`,
}
