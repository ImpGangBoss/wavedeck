import type { Catalogue } from '..'

/** 命令的说明，以及电脑读取器出错时面板显示的内容。 */
export const reader: Catalogue['reader'] = {
  commandDescription: 'Wavedeck 实时仪表盘：打开、关闭、重置，或图标字体帮助',
  noPython: '请安装 Python 3.9 或更高版本，以查看电脑、Git 和测试',
  late: '电脑未及时响应，正在重试',
  silent: '电脑读取器未返回任何内容，正在重试',
  failed: '电脑读取器出错',
}
