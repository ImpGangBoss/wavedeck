import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('zh-Hans')

export const alerts: Catalogue['alerts'] = {
  waitedFor: (duration: string, since: string) => `已等 ${duration}，自 ${since} 起`,
  waitsForYou: '等你回复',
  answerInChat: '请在聊天中回复，会话会从那里继续。',
  memoryRunsOut: '内存即将耗尽',
  memory: '内存',
  memoryUsed: (used: string, total: string) => `${used} / ${total} GB`,
  memoryHeld: (used: string, total: string, program: string, held: string) => `${used} / ${total} GB，${program} 占用 ${held} GB`,
  unityWaitsForAnswer: 'Unity 在等待响应',
  unityWaits: 'Unity 等待',
  unityNotResponding: 'Unity 无响应',
  unityStuck: 'Unity 卡住',
  scriptErrors: (amount: number) => `${amount} 个${plural(amount, { other: '脚本错误' })}`,
  compileErrors: (amount: number) => `${amount} 个 CS ${plural(amount, { other: '错误' })}`,
  lastScriptsRun: 'Unity 仍在运行上次编译成功的脚本。',
  testsFailed: (amount: number, suite: string) => `${suite} 有 ${amount} 个${plural(amount, { other: '测试' })}失败`,
  failed: (amount: number) => `${amount} 个失败`,
  contextFull: (percent: number) => `上下文已用 ${percent}%`,
  context: (percent: number) => `上下文 ${percent}%`,
  runCompact: '运行 /compact 腾出空间',
  claudeSpend: 'Claude 支出上限',
  claudeLimit: (span: string) => `Claude ${span}`,
  codexLimit: (span: string) => `Codex ${span}`,
  used: (percent: number) => `已用 ${percent}%`,
  diskLeft: (letter: string, free: string) => `磁盘 ${letter} 仅剩 ${free} GB`,
  disk: (letter: string, free: string) => `磁盘 ${letter} ${free} GB`,
}
