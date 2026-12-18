import type { Catalogue } from '..'

export const session: Catalogue['session'] = {
  waits: '等待',
  waitsForYou: '等你处理',
  working: '工作中',
  idle: '空闲',
  lastTurnTook: (took: string) => `上一轮 ${took}`,
  running: (amount: number) => `${amount} 运行中`,
  agentsRunning: (amount: number) => `${amount} 个代理运行中`,
  failed: (amount: number) => `${amount} 失败`,
  failedCalls: (amount: number) => `${amount} 次调用失败`,
  edits: (amount: number) => `${amount} 处编辑`,

  context: '上下文',
  compactsAt: '压缩阈值',
  toCompaction: '距压缩',
  free: '剩余',
  freeTokens: (amount: string) => `${amount} token`,
  atThisPace: '按此速度',
  compactsIn: (time: string) => `约${time}后压缩`,
  fullIn: (time: string) => `约${time}后占满`,
  modelWindow: '上下文窗口',
  compacted: '已压缩',
  compactedTimes: (times: number, isEstimate: boolean, lastAt: string | null) =>
    `${times} 次${isEstimate ? '（估算）' : ''}${lastAt ? `，最近一次 ${lastAt}` : ''}`,
  whatFillsIt: '占用构成（估算）：',
  theRest: '其余',

  git: 'Git',
  changed: '已修改',
  new: '新增',
  newFiles: () => '个新文件',
  toPush: '待推送',
  toPull: '待拉取',
  uncommitted: (changed: number, fresh: number) =>
    [...(changed ? [`${changed} 已修改`] : []), ...(fresh > 0 ? [`${fresh} 新增`] : [])].join('，'),
  notCommitted: '未提交',
  andMore: (amount: number) => `还有 ${amount} 项`,
  toPushFact: '待推送',
  commits: (amount: number) => `${amount} 个提交`,
  pushesTo: '推送到',
  allCommitted: '已全部提交',
  allPushed: '已全部推送',

  spendNote: '网关根据 token 数估算，并非账单。',
  reading: '读数',
  readingAt: (time: string, ago: string) => `${time}，${ago}前；其他会话可能已用掉更多`,
  window: '窗口',
  reset: '已重置',
  asOf: (time: string) => `截至 ${time}`,

  cost: '成本',
  lastTurn: '上一轮',
  lastTurnWas: (cost: string | null, took: string, edits: number, errors: number) =>
    `${cost ? `${cost}，` : ''}${took}，${edits} 处编辑，${errors} 个错误`,
  thisSession: '本会话',
  sessionCost: (cost: string, requests: number) => `${requests} 次请求共 ${cost}`,
  fromCache: '缓存命中',
  cacheShare: (session: string, lastTurn: string | null) =>
    `本会话输入的 ${session}${lastTurn ? `，上一轮 ${lastTurn}` : ''}`,
  cacheWarm: '缓存有效',
  warmUntil: (time: string, ttl: string | null) => `至 ${time}${ttl ? `，保留 ${ttl}` : ''}`,
  lastMiss: '上次未命中',

  model: '模型',
  firstToken: '首 token',
  firstTokenAfter: (seconds: string) => `${seconds} 秒后`,

  project: '项目',
  branch: '分支',
  lastCommit: '最近提交',
}
