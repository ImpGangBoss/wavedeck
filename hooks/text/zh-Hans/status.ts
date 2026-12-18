import type { Catalogue } from '..'

export const status: Catalogue['status'] = {
  waitsFor: what => `等待${what}`,
  context: percent => `上下文 ${percent}%`,
  fiveHours: '5小时',
  sevenDays: '7天',
  spend: percent => `支出 ${percent}%`,
  till: when => `至 ${when}`,
  agentsRunning: amount => `${amount} 个代理运行中`,
  advising: '顾问建议中',
  denied: amount => `已拒绝 ${amount}`,
}
