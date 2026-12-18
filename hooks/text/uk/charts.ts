import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('uk')

export const charts: Catalogue['charts'] = {
  peak: (percent: number) => `пік ${percent}%`,
  minutes: (minutes: number) => `${minutes} хв`,
  hours: (hours: number) => `${hours} год`,
  hoursMinutes: (hours: number, minutes: number) => `${hours} год ${minutes} хв`,
  highest: 'Максимум',
  highestInLast: (percent: number, span: string) => `${percent}% за останні ${span}`,
  highestInLastMinute: (percent: number) => `${percent}% за останню хвилину`,
  onAverage: 'У середньому',
  busy: 'Зайнято',
  busyThreads: (busy: number, threads: number) =>
    `близько ${busy} з ${threads} ${plural(threads, { one: 'потоку', few: 'потоків', many: 'потоків', other: 'потоку' })}`,
  temperature: 'Температура',
  power: 'Потужність',
  watts: (watts: number) => `${watts} Вт`,
  inMinutes: (minutes: number) => `за ${minutes} хв`,
}
