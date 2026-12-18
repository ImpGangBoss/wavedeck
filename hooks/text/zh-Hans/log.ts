import type { Catalogue } from '..'

const MOMENTS: Record<string, string> = {
  'before a plan': '计划前',
  'error repeats': '错误重复',
  'before done': '完成前',
}

const TRIGGERS: Record<string, string> = { manual: '手动', auto: '自动', plugin: '插件' }

/** 日志条目。 */
export const log: Catalogue['log'] = {
  consultAt: (moment, via) => `${MOMENTS[moment] ?? moment} · ${via}`,
  consulted: via => `已咨询 · ${via}`,
  viaTool: name => `${name} 工具`,
  advice: text => `建议：${text}`,
  adviceReturned: '已返回建议',
  compacted: trigger => `上下文已压缩（${TRIGGERS[trigger] ?? trigger}）`,
  compactedEstimated: '上下文已压缩（估计）',
  resumed: '已恢复',
  hitMaxTokens: '达到 max_tokens',
  spawned: type => `已启动 · ${type}`,
  done: took => `完成 · ${took}`,
  stopped: '已停止',
  failed: '失败',
  callDenied: call => `${call}  已拒绝`,
  deniedByRule: detail => `被规则拒绝 · ${detail}`,
  who: { you: '你', main: '主会话', gate: '权限', engine: '引擎', agent: '代理' },
}
