import type { Catalogue } from '..'

/** 会话状态：在等待什么，什么开启了这一轮。 */
export const core: Catalogue['core'] = {
  waits: {
    'permission prompt': { short: '授权', sentence: 'Claude 正在等待你的授权' },
    'input needed': { short: '回答', sentence: 'Claude 正在等待你的回答' },
    'dialog open': { short: '对话框', sentence: '有对话框在等待你' },
    'goal proposal': { short: '目标', sentence: 'Claude 提出了目标，等待你确认' },
    'sandbox request': { short: '沙箱外权限', sentence: 'Claude 请求在沙箱外工作' },
    'worker request': { short: '工作者', sentence: '有工作者在等待你' },
  },
  waitOther: { short: '你', sentence: 'Claude 正在等待你' },
  taggedFrom: (kind, from) => `来自 ${from} 的 ${kind}`,
}
