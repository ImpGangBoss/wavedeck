import type { Catalogue } from '..'

export const commands: Catalogue['commands'] = {
  usage: '用法：/wavedeck open 显示面板，close 隐藏面板，reset 重新开始统计代理、日志和计数，font 说明如何获取图标。',
  closed: 'Wavedeck 已关闭。/wavedeck 可再次打开。',
  forgot: 'Wavedeck 已清除本次会话：代理、日志、检查和计数重新开始。',
  notShown: (reason: string) => `Wavedeck 尚未显示：${reason}`,
  opened: 'Wavedeck 已打开。点击某行查看详情，或按 ctrl+x tab 聚焦面板。',
  couldNotDraw: (reason: string) => `Wavedeck 无法绘制：${reason}`,
  moreRunning: (amount: number) => `另有 ${amount} 个运行中`,
  tooLow: '窗口太矮，放不下其余内容',
  legend: '图例',
}
