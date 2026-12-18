import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('zh-Hans')

export const common: Catalogue['common'] = {
  running: (amount: number) => `${amount} ${plural(amount, { other: '运行中' })}`,
  list: (parts: string[]) => parts.join('，'),
}
