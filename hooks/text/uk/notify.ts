import type { Catalogue } from '..'

/** Що каже сповіщення. */
export const notify: Catalogue['notify'] = {
  doneAfter: took => `Claude завершив за ${took}`,
  limitRunsOut: (limit, at, resets) => `Ліміт «${limit}» за цього темпу скінчиться близько ${at}, раніше, ніж оновиться о ${resets}`,
}
