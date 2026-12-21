import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('zh-Hans')

export const sections: Catalogue['sections'] = {
  taller: '… 加高窗口以查看其余内容',
  last: (span: string) => `最近 ${span}`,
  advisor: '顾问',
  thinking: '思考中',
  onCall: '待命',
  loops: (amount: number) => `${amount} ${plural(amount, { other: '个后台循环' })}`,
  earlier: (amount: number) => `更早 ${amount} 个`,
  idleTools: (_amount: number): string => '空闲',
  noLimitsYet: '限额未知',
  askForLimits: '/wavedeck limits 可查询',
  work: '任务',
  claudeAgents: 'Claude 代理',
  agents: '代理',
  tests: '测试',
  noneYet: '暂无',
  noReading: '无读数',
  computer: '电脑',
  readingComputer: '正在读取电脑信息…',
  thisAgent: '此代理',
  log: '日志',
}
