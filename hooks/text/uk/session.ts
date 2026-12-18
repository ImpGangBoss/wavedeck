import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('uk')

const edits = (amount: number) => `${amount} ${plural(amount, { one: 'правка', few: 'правки', many: 'правок', other: 'правки' })}`

const requests = (amount: number) => `${amount} ${plural(amount, { one: 'запит', few: 'запити', many: 'запитів', other: 'запиту' })}`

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
  new: 'нових',
  newFiles: (amount: number) => plural(amount, { one: 'новий файл', few: 'нові файли', many: 'нових файлів', other: 'нового файлу' }),
  toPush: 'до відправки',
  toPull: 'до отримання',
  uncommitted: (changed: number, fresh: number) =>
    [...(changed ? [`${changed} змінено`] : []), ...(fresh > 0 ? [`${fresh} нових`] : [])].join(', '),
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
  requests,
  lastTurn: 'Останній хід',
  lastTurnWas: (cost: string | null, took: string, editCount: number, errors: number) =>
    `${cost ? `${cost}, ` : ''}${took}, ${edits(editCount)}, ${errors} ${plural(errors, { one: 'помилка', few: 'помилки', many: 'помилок', other: 'помилки' })}`,
  thisSession: 'Ця сесія',
  sessionCost: (cost: string, requestCount: number) => `${cost} за ${requests(requestCount)}`,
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
  access: 'Доступ',
  modes: {
    default: 'спершу питає',
    plan: 'лише план',
    acceptEdits: 'правки без питань',
    auto: 'авто',
    dontAsk: 'лише дозволені інструменти',
    bypassPermissions: 'повний доступ',
  },
  modeNotes: {
    acceptEdits: 'Команди все одно спершу питають.',
    auto: 'Класифікатор схвалює безпечні дії, а про решту питає вас.',
    bypassPermissions: 'Зупинити можуть лише правила заборони в налаштуваннях.',
  },
}
