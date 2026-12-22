import type { Catalogue } from '..'

const DAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

export const limits: Catalogue['limits'] = {
  fiveHours: '5小时',
  sevenDays: '7天',
  otherModels: 'agy 中的 Claude/GPT',
  spend: '支出',
  ended: '已结束，此后尚无新读数',
  /** No space: a reset time with its arrow has 11 cells, and the day alone takes four. */
  dayTime: (day: number, time: string) => `${DAYS[day]}${time}`,
  /** Month and day as numbers: a date column holds 7 cells, and 12月18日 would take 10. */
  date: (month: number, day: number) => `${month + 1}/${day}`,
  minutes: (amount: number) => `${amount}分钟`,
  hours: (amount: number) => `${amount}小时`,
  days: (amount: number) => `${amount}天`,
  daysHours: (days: number, hours: number) => `${days}天${hours}小时`,
  hoursMinutes: (hours: number, minutes: number) => `${hours}小时${minutes}分钟`,
  spanDays: (amount: number) => `${amount}天`,
  spanHours: (amount: number) => `${amount}小时`,
  lastsFor: (span: string) => `还剩≈${span}`,
  inTime: (span: string) => `，${span}后`,
  resets: '重置',
  resetsAt: (when: string, until: string) => `${when}，${until}后`,
  atThisPace: '按此速度',
  runsOutAt: (when: string) => `将于 ${when} 用尽`,
  usedByThen: (percent: number) => `届时用掉 ${percent}%`,
  lastMinutes: (minutes: number) => `近${minutes}分钟`,
  nothingUsed: '未使用',
  recentRunsOutAt: (when: string) => `按此速度将于 ${when} 用尽`,
  recentUsedByThen: (percent: number) => `按此速度届时用掉 ${percent}%`,
}
