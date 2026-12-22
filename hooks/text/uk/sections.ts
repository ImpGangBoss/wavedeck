import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('uk')

export const sections: Catalogue['sections'] = {
  taller: '… решту видно у вищому вікні',
  last: (span: string) => `за останні ${span}`,
  advisor: 'Порадник',
  thinking: 'думає',
  onCall: 'на зв’язку',
  loops: (amount: number) =>
    `${amount} ${plural(amount, { one: 'фоновий цикл', few: 'фонові цикли', many: 'фонових циклів', other: 'фонового циклу' })}`,
  earlier: (amount: number) => `${amount} раніше`,
  idleTools: (amount: number) => plural(amount, { one: 'Простоює', other: 'Простоюють' }),
  noLimitsYet: 'Ліміти ще невідомі',
  askForLimits: '/wavedeck limits запитає їх',
  work: 'Робота',
  claudeAgents: 'Агенти Claude',
  agents: 'Агенти',
  tests: 'Тести',
  noneYet: 'ще немає',
  noReading: 'Помилка',
  computer: 'Комп’ютер',
  readingComputer: 'Читаю дані комп’ютера…',
  thisAgent: 'цей агент',
  log: 'Журнал',
}
