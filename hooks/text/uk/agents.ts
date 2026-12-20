import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('uk')

export const agents: Catalogue['agents'] = {
  agent: 'агент',
  starting: 'запускається…',
  share: 'Частка',
  shareOf: (percent: number) => `${percent}% вхідних токенів сесії`,
  kind: 'Тип',
  started: 'Початок',
  startedWith: (time: string, steps: number, wrote: string) =>
    `${time}, ${steps} ${plural(steps, { one: 'крок', few: 'кроки', many: 'кроків', other: 'кроку' })}${wrote ? `, написав ${wrote} токенів` : ''}`,
  model: 'Модель',
  folder: 'Папка',
  context: 'Контекст',
  contextOf: (used: string, window: string, percent: number) => `${used} з ${window}, ${percent}%`,
  tokens: 'Токени',
  tokensOf: (sent: string, wrote: string) => `${sent} на вхід, ${wrote} на вихід`,
  plan: 'Тариф',
  reported: 'Оновлено',
  ago: (span: string) => `${span} тому`,
  window: 'Вікно',
  reset: 'скинуто',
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
