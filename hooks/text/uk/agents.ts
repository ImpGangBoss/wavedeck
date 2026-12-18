import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('uk')

export const agents: Catalogue['agents'] = {
  agent: 'агент',
  share: 'Частка',
  shareOf: (percent: number) => `${percent}% вхідних токенів сесії`,
  kind: 'Тип',
  started: 'Початок',
  startedWith: (time: string, steps: number, wrote: string) =>
    `${time}, ${steps} ${plural(steps, { one: 'крок', few: 'кроки', many: 'кроків', other: 'кроку' })}${wrote ? `, написав ${wrote} токенів` : ''}`,
  model: 'Модель',
  folder: 'Папка',
  reported: 'Оновлено',
  ago: (span: string) => `${span} тому`,
  window: 'Вікно',
  reset: 'скинуто',
  limitsOld: (span: string) => `ліміти: ${span} тому`,
  idle: 'простоює',
  waitsForAnswer: 'чекає на відповідь',
  closed: 'закрито',
  noErrors: 'без помилок',
  unityStates: {
    ready: 'готовий',
    playing: 'гра',
    paused: 'пауза',
    testing: 'тести',
    compiling: 'компіляція',
    reloading: 'перезавантаження',
    importing: 'імпорт',
    busy: 'зайнятий',
    dialog: 'діалог',
    'not responding': 'не відповідає',
  },
}
