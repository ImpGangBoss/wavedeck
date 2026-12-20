import type { Catalogue } from '..'

export const commands: Catalogue['commands'] = {
  usage: '用法：/wavedeck open 显示面板，close 隐藏面板，reset 重新开始统计代理、日志和计数，font 说明如何获取图标，limits 立即向 Codex 和 agy 查询限额，gemini 持续获取 Gemini 的限额。',
  closed: 'Wavedeck 已关闭。/wavedeck 可再次打开。',
  forgot: 'Wavedeck 已清除本次会话：代理、日志、检查和计数重新开始。',
  notShown: (reason: string) => `Wavedeck 尚未显示：${reason}`,
  opened: 'Wavedeck 已打开。点击某行查看详情，或按 ctrl+x tab 聚焦面板。',
  noTools: '无处可查限额：这里既没有 codex 也没有 agy。',
  limitsNow: (tool: string, windows: string[]) => `${tool}：${windows.join('，')}。`,
  noLimits: (tool: string) => `${tool} 未给出限额。`,
  gemini: {
    on: 'Wavedeck 已向 agy 请求限额：在 agy 中打开一次对话后即会显示。/wavedeck gemini off 可撤销。',
    off: 'Wavedeck 不再向 agy 请求限额，其脚本已从 agy 文件夹中移除。',
    taken: '未做任何更改：agy 已在运行您自己的状态栏命令，而它只能有一个。',
    absent: '未找到 agy：请安装 Antigravity CLI，打开一次后重试。',
    failed: '无法读取或更改 agy 的设置：~/.gemini/antigravity-cli/settings.json',
  },
  couldNotDraw: (reason: string) => `Wavedeck 无法绘制：${reason}`,
  moreRunning: (amount: number) => `另有 ${amount} 个运行中`,
  tooLow: '窗口太矮，放不下其余内容',
}
