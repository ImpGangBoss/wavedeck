import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('zh-Hans')

export const results: Catalogue['results'] = {
  allowed: '已允许',
  approved: '已批准',
  asksYou: '待确认',
  denied: '已拒绝',
  allowedName: '权限',
  asks: (amount: number) => `${amount} ${plural(amount, { other: '待确认' })}`,
  deniedCount: (amount: number) => `${amount} 已拒绝`,
  allowedCount: (amount: number) => `${amount} 已允许`,
  passed: '通过',
  failed: '失败',
  skipped: '跳过',
  result: '结果',
  resultOf: (passed: number, failed: number, skipped: number) => `通过 ${passed}，失败 ${failed}，跳过 ${skipped}`,
  ended: '结束',
  took: (time: string) => `用时 ${time}`,
  andMore: (amount: number) => `另有 ${amount} 个`,
  dayTime: (day: string, time: string) => `${day} ${time}`,
}
