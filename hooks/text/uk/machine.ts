import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('uk')

export const machine: Catalogue['machine'] = {
  commit: 'Виділено',
  free: 'Вільно',
  top: 'Найбільші',
  gb: 'ГБ',
  gigabytes: (amount: string) => `${amount} ГБ`,
  processes: (amount: number) => `${amount} ${plural(amount, { one: 'процес', few: 'процеси', many: 'процесів', other: 'процесу' })}`,
  disk: (letter: string) => `Диск ${letter}`,
  diskFree: (free: string, total: string) => `вільно ${free} з ${total} ГБ`,
}
