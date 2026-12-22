import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('uk')

const DAYS = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']

const MONTHS = ['січ', 'лют', 'бер', 'квіт', 'трав', 'черв', 'лип', 'серп', 'вер', 'жовт', 'лист', 'груд']

export const limits: Catalogue['limits'] = {
  fiveHours: '5 годин',
  sevenDays: '7 днів',
  otherModels: 'Claude/GPT в agy',
  spend: 'Витрати',
  ended: 'завершено, нових даних ще немає',
  dayTime: (day: number, time: string) => `${DAYS[day]} ${time}`,
  date: (month: number, day: number) => `${day} ${MONTHS[month]}`,
  minutes: (amount: number) => `${amount} хв`,
  hours: (amount: number) => `${amount} год`,
  days: (amount: number) => `${amount} дн`,
  daysHours: (days: number, hours: number) => `${days} дн ${hours} год`,
  hoursMinutes: (hours: number, minutes: number) => `${hours} год ${minutes} хв`,
  spanDays: (amount: number) => `${amount} ${plural(amount, { one: 'день', few: 'дні', many: 'днів', other: 'дня' })}`,
  spanHours: (amount: number) => `${amount} ${plural(amount, { one: 'година', few: 'години', many: 'годин', other: 'години' })}`,
  lastsFor: (span: string) => `ще ≈${span}`,
  inTime: (span: string) => `, за ${span}`,
  resets: 'Скидання',
  resetsAt: (when: string, until: string) => `${when}, через ${until}`,
  atThisPace: 'За цим темпом',
  runsOutAt: (when: string) => `вичерпається ${when}`,
  usedByThen: (percent: number) => `${percent}% на момент скидання`,
  lastMinutes: (minutes: number) => `Останні ${minutes} хв`,
  nothingUsed: 'нічого не витрачено',
  recentRunsOutAt: (when: string) => `таким темпом вичерпається ${when}`,
  recentUsedByThen: (percent: number) => `таким темпом ${percent}% на момент скидання`,
}
