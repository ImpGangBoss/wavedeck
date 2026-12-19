import type { Catalogue } from '..'

export const cards: Catalogue['cards'] = {
  until: (when: string) => `до ${when}`,
  noReading: 'Дані з’являться з першою відповіддю Claude',
  nothingYet: 'Ще нічого',
  linesIn: (amount: string, span: string) => `${amount} ${span}`,

  share: (name: string, percent: number) => `${name}: ${percent}%`,
  shareAtTime: (name: string, percent: number, passed: number) => `${name}: використано ${percent}%, минуло ${passed}% часу`,
  history: (name: string, now: number, peak: number) => `${name}: зараз ${now}%, найбільше ${peak}%`,
  lastChecks: (amount: number) => `останні перевірки, ${amount}`,
  runsNow: 'працює зараз',
  done: 'готово',
  failed: 'збій',
  stopped: 'зупинено',
}
