import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('uk')

export const common: Catalogue['common'] = {
  running: (amount: number) => `${amount} ${plural(amount, { one: 'працює', other: 'працюють' })}`,
  list: (parts: string[]) => parts.join(', '),
}
