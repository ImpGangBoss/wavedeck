import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('zh-Hans')

export const agents: Catalogue['agents'] = {
  agent: '代理',
  share: '占比',
  shareOf: (percent: number) => `占会话输入 token 的 ${percent}%`,
  kind: '类型',
  started: '开始',
  startedWith: (time: string, steps: number, wrote: string) =>
    `${time}，${steps} ${plural(steps, { other: '步' })}${wrote ? `，输出 ${wrote} token` : ''}`,
  model: '模型',
  folder: '文件夹',
  reported: '更新于',
  ago: (span: string) => `${span}前`,
  window: '窗口',
  reset: '已重置',
  limitsOld: (span: string) => `限额 ${span}前更新`,
  idle: '空闲',
  waitsForAnswer: '等待你的回复',
  closed: '已关闭',
  noErrors: '无错误',
  unityStates: {
    ready: '就绪',
    playing: '运行中',
    paused: '已暂停',
    testing: '测试中',
    compiling: '编译中',
    reloading: '重新加载',
    importing: '导入中',
    busy: '忙碌',
    dialog: '对话框',
    'not responding': '无响应',
  },
}
