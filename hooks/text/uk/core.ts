import type { Catalogue } from '..'

/** Стан сесії: на що чекає, що відкрило хід. Коротке слово стоїть і окремо, і після «чекає на». */
export const core: Catalogue['core'] = {
  waits: {
    'permission prompt': { short: 'дозвіл', sentence: 'Claude чекає на ваш дозвіл' },
    'input needed': { short: 'відповідь', sentence: 'Claude чекає на вашу відповідь' },
    'dialog open': { short: 'діалог', sentence: 'Діалог чекає на вас' },
    'goal proposal': { short: 'ціль', sentence: 'Claude пропонує ціль і чекає на вас' },
    'sandbox request': { short: 'вихід із пісочниці', sentence: 'Claude просить дозволу працювати поза пісочницею' },
    'worker request': { short: 'запит виконавця', sentence: 'Виконавець чекає на вас' },
  },
  waitOther: { short: 'вас', sentence: 'Claude чекає на вас' },
  taggedFrom: (kind, from) => `${kind} від ${from}`,
}
