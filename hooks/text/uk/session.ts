import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('uk')

const edits = (amount: number) => `${amount} ${plural(amount, { one: 'правка', few: 'правки', many: 'правок', other: 'правки' })}`


export const session: Catalogue['session'] = {
  waits: 'чекає',
  waitsForYou: 'чекає на вас',
  working: 'працює',
  idle: 'простій',
  lastTurnTook: (took: string) => `останній хід ${took}`,
  running: (amount: number) => `${amount} у роботі`,
  agentsRunning: (amount: number) =>
    `${amount} ${plural(amount, { one: 'агент', few: 'агенти', many: 'агентів', other: 'агента' })} у роботі`,
  failed: (amount: number) => `${amount} ${plural(amount, { one: 'збій', few: 'збої', many: 'збоїв', other: 'збою' })}`,
  failedCalls: (amount: number) =>
    `${amount} ${plural(amount, { one: 'невдалий виклик', few: 'невдалі виклики', many: 'невдалих викликів', other: 'невдалого виклику' })}`,
  edits,

  context: 'Контекст',
  compactsAt: 'Стиснення від',
  toCompaction: 'До стиснення',
  free: 'Вільно',
  freeTokens: (amount: string) => `${amount} токенів`,
  atThisPace: 'За цим темпом',
  compactsIn: (time: string) => `стиснення приблизно за ${time}`,
  fullIn: (time: string) => `заповниться приблизно за ${time}`,
  modelWindow: 'Вікно моделі',
  compacted: 'Стиснуто',
  compactedTimes: (times: number, isEstimate: boolean, lastAt: string | null) =>
    `${times} ${plural(times, { one: 'раз', few: 'рази', many: 'разів', other: 'раза' })}${isEstimate ? ' (оцінка)' : ''}${lastAt ? `, востаннє о ${lastAt}` : ''}`,
  whatFillsIt: 'Чим заповнено (оцінка):',
  theRest: 'Решта',

  git: 'Git',
  changed: 'змінено',
  new: 'додано',
  newFiles: (amount: number) => plural(amount, { one: 'новий файл', few: 'нові файли', many: 'нових файлів', other: 'нового файлу' }),
  toPush: 'до відправки',
  toPull: 'до отримання',
  uncommitted: (changed: number, fresh: number) =>
    [...(changed ? [`${changed} змінено`] : []), ...(fresh > 0 ? [`${fresh} додано`] : [])].join(', '),
  notCommitted: 'Не закомічено',
  andMore: (amount: number) => `і ще ${amount}`,
  toPushFact: 'Не відправлено',
  commits: (amount: number) => `${amount} ${plural(amount, { one: 'коміт', few: 'коміти', many: 'комітів', other: 'коміту' })}`,
  pushesTo: 'Відправка в',
  allCommitted: 'усе закомічено',
  allPushed: 'усе відправлено',

  spendNote: 'Оцінка шлюзу за кількістю токенів, а не рахунок.',
  reading: 'Дані',
  readingAt: (time: string, ago: string) => `о ${time}, ${ago} тому; інші сесії могли витратити більше`,
  window: 'Вікно',
  reset: 'скинуто',
  asOf: (time: string) => `станом на ${time}`,

  cost: 'Вартість',
  lastTurn: 'Останній хід',
  lastTurnWas: (cost: string | null, took: string, editCount: number, errors: number) =>
    `${cost ? `${cost}, ` : ''}${took}, ${edits(editCount)}, ${errors} ${plural(errors, { one: 'помилка', few: 'помилки', many: 'помилок', other: 'помилки' })}`,
  thisSession: 'Ця сесія',
  thisTurn: 'цей хід',
  fromCacheShort: 'з кешу',
  sessionCost: (cost: string) => `≈${cost}, оцінка, Claude разом з агентами`,
  tokensSince: (time: string) => `Токени з ${time}:`,
  spentTokens: (sent: string, wrote: string, cached: string | null) =>
    `${sent} вхід, ${wrote} вихід${cached ? `, ${cached} з кешу` : ''}`,
  together: 'Разом',
  fromCache: 'З кешу',
  cacheShare: (session: string, lastTurn: string | null) =>
    `${session} вводу за сесію${lastTurn ? `, ${lastTurn} за останній хід` : ''}`,
  cacheWarm: 'Кеш теплий',
  warmUntil: (time: string, ttl: string | null) => `до ${time}${ttl ? `, живе ${ttl}` : ''}`,
  lastMiss: 'Промах кешу',

  model: 'Модель',
  firstToken: 'Перший токен',
  firstTokenAfter: (seconds: string) => `через ${seconds} с`,

  project: 'Проєкт',
  branch: 'Гілка',
  lastCommit: 'Останній коміт',
}
