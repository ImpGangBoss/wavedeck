import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('zh-Hans')

export const frame: Catalogue['frame'] = {
  legend: '图例',
  hideLegend: '隐藏图例',
  notify: '通知',
  sound: '声音',
  off: (word: string) => `${word}已关`,
  chartAlt: (readings: number, peak: number) => `${readings} 个${plural(readings, { other: '读数' })}的图表，最高处为其高度的 ${peak}%`,
}
