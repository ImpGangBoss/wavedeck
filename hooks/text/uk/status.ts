import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('uk')

export const status: Catalogue['status'] = {
  waitsFor: what => `чекає на ${what}`,
  context: percent => `контекст ${percent}%`,
  fiveHours: '5 год',
  sevenDays: '7 дн',
  spend: percent => `витрати ${percent}%`,
  till: when => `до ${when}`,
  agentsRunning: amount => `${amount} ${plural(amount, { one: 'агент', few: 'агенти', many: 'агентів', other: 'агента' })} у роботі`,
  advising: 'порадник радить',
  denied: amount => `відхилено ${amount}`,
}
