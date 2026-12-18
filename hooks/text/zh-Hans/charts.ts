import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('zh-Hans')

export const charts: Catalogue['charts'] = {
  peak: (percent: number) => `峰值 ${percent}%`,
  minutes: (minutes: number) => `${minutes}分钟`,
  hours: (hours: number) => `${hours}小时`,
  hoursMinutes: (hours: number, minutes: number) => `${hours}小时${minutes}分`,
  highest: '最高',
  highestInLast: (percent: number, span: string) => `最近${span}内 ${percent}%`,
  highestInLastMinute: (percent: number) => `最近1分钟内 ${percent}%`,
  onAverage: '平均',
  busy: '繁忙',
  busyThreads: (busy: number, threads: number) => `约 ${busy} / ${threads} 个${plural(threads, { other: '线程' })}`,
  temperature: '温度',
  power: '功耗',
  watts: (watts: number) => `${watts} W`,
  inMinutes: (minutes: number) => `${minutes}分钟内`,
}
