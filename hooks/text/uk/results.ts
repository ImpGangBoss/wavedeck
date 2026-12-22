import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('uk')

export const results: Catalogue['results'] = {
  allowed: 'дозволено',
  approved: 'схвалено',
  asksYou: 'чекає на вас',
  denied: 'відхилено',
  allowedName: 'Дозволи',
  asks: (amount: number) => `${amount} ${plural(amount, { one: 'чекає на вас', other: 'чекають на вас' })}`,
  deniedCount: (amount: number) => `${amount} відхилено`,
  allowedCount: (amount: number) => `${amount} дозволено`,
  passed: 'пройдено',
  failed: 'провалено',
  skipped: 'пропущено',
  result: 'Результат',
  resultOf: (passed: number, failed: number, skipped: number) => `${passed} пройдено, ${failed} провалено, ${skipped} пропущено`,
  ended: 'Завершено',
  took: (time: string) => `тривало ${time}`,
  andMore: (amount: number) => `і ще ${amount}`,
  dayTime: (day: string, time: string) => `${day} ${time}`,
}
