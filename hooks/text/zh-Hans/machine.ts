import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('zh-Hans')

export const machine: Catalogue['machine'] = {
  commit: '已提交',
  free: '可用',
  top: '占用最多',
  gb: 'GB',
  gigabytes: (amount: string) => `${amount} GB`,
  processes: (amount: number) => `${amount} 个${plural(amount, { other: '进程' })}`,
  disk: (letter: string) => `磁盘 ${letter}`,
  diskFree: (free: string, total: string) => `可用 ${free} / ${total} GB`,
}
