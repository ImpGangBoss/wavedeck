import { pluralFor } from '../plural'

const plural = pluralFor('en')

/** The status line under the prompt. */
export const status = {
  waitsFor: (what: string) => `waits for ${what}`,
  context: (percent: number) => `ctx ${percent}%`,
  fiveHours: '5h',
  sevenDays: '7d',
  spend: (percent: number) => `spend ${percent}%`,
  till: (when: string) => `till ${when}`,
  agentsRunning: (amount: number) => `${amount} ${plural(amount, { one: 'agent', other: 'agents' })} running`,
  advising: 'advising',
  denied: (amount: number) => `denied ${amount}`,
}
