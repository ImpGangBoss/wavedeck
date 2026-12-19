import type { Catalogue } from '..'

export const cards: Catalogue['cards'] = {
  until: (when: string) => `${when} 重置`,
  noReading: 'Claude 首次回答后显示读数',
  nothingYet: '暂无内容',
  linesIn: (amount: string, span: string) => `${span} ${amount} 条`,

  share: (name: string, percent: number) => `${name}：${percent}%`,
  shareAtTime: (name: string, percent: number, passed: number) => `${name}：已用 ${percent}%，时间已过 ${passed}%`,
  history: (name: string, now: number, peak: number) => `${name}：当前 ${now}%，最高 ${peak}%`,
  lastChecks: (amount: number) => `最近 ${amount} 次检查`,
  runsNow: '正在运行',
  done: '完成',
  failed: '失败',
  stopped: '已停止',
}
