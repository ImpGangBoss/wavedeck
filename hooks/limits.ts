import { TEXT, QUIET, COLORS, ICON } from './look'
import { fact, hhmm, isSameDay, seg, shade } from './row'
import type { Row } from './row'

export const HOUR = 3_600_000
const MINUTE = 60_000
const MINUTES_PER_DAY = 1440

export const ENDED = 'ended, no new reading since'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const dayTime = (at: number, now: number) => `${isSameDay(at, now) ? '' : `${DAYS[new Date(at).getDay()]} `}${hhmm(at)}`

export const resets = (at: number | null | undefined, now: number): Row =>
  !at || at <= now ? [] : [seg(`${ICON.reset} `, QUIET), seg(dayTime(at, now), TEXT)]

export const when = (at: number, now: number) =>
  isSameDay(at, now) ? hhmm(at) : `${MONTHS[new Date(at).getMonth()]} ${new Date(at).getDate()}`

const untilWord = (minutes: number) =>
  minutes >= MINUTES_PER_DAY
    ? `${Math.floor(minutes / MINUTES_PER_DAY)} d ${Math.floor((minutes % MINUTES_PER_DAY) / 60)} h`
    : `${Math.floor(minutes / 60)} h ${minutes % 60} min`

export const limitMore = (percent: number, resetsAt: number | null | undefined, lengthMs: number, now: number): Row[] => {
  if (!resetsAt || resetsAt <= now) return []
  const start = resetsAt - lengthMs
  const spent = now - start
  const usedAtReset = spent > 0 ? (percent / spent) * lengthMs : 0
  const minutesLeft = Math.ceil((resetsAt - now) / MINUTE)
  const hasPace = spent >= lengthMs * 0.02 && percent > 0
  const paceFact = () =>
    usedAtReset > 100
      ? fact('At this pace', `it runs out at ${dayTime(start + (spent * 100) / percent, now)}`, COLORS.bad)
      : fact('At this pace', `${Math.round(usedAtReset)}% used by then`, shade(usedAtReset, TEXT))
  return [fact('Resets', `${dayTime(resetsAt, now)}, in ${untilWord(minutesLeft)}`), ...(hasPace ? [paceFact()] : [])]
}

export const passed = (resetsAt: number | null | undefined, lengthMs: number, now: number) =>
  !resetsAt || resetsAt <= now ? null : 100 - ((resetsAt - now) / lengthMs) * 100

export const limitName = (kind: string): string | null => {
  if (/five|5.?h/i.test(kind)) return '5 hours'
  if (/^seven[_ -]?days?$|^7.?d$/i.test(kind)) return '7 days'
  return null
}

export const spanOf = (minutes: number) =>
  minutes > MINUTES_PER_DAY ? `${Math.round(minutes / MINUTES_PER_DAY)} days` : `${Math.round(minutes / 60)} hours`

export const agoWord = (ms: number) => {
  const minutes = Math.max(0, Math.floor(ms / MINUTE))
  if (minutes < 60) return `${minutes} min`
  if (minutes < MINUTES_PER_DAY) return `${Math.floor(minutes / 60)} h`
  return `${Math.floor(minutes / MINUTES_PER_DAY)} d`
}

/** A window that has ended since the last report is 0 and not measured until the next one. */
export const limitNow = (limit: { pct: number; resetsAt?: number | null }, now: number) =>
  limit.resetsAt != null && limit.resetsAt <= now
    ? { pct: 0, resetsAt: null, isReset: true }
    : { pct: limit.pct, resetsAt: limit.resetsAt ?? null, isReset: false }
