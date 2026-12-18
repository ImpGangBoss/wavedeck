import type { Snap, TestRun, Unity } from '../types'
import type { Deck } from './deck'
import { TEXT, ICON, COLORS } from './look'
import { LONG_WAIT_MS, waitWords } from './core'
import { HOUR, limitMore, limitNow, limitName, spanOf, SPEND } from './limits'
import { isTight, programs } from './machine'
import { testMore } from './results'
import { adds, count, flat, hhmm, padTo, rowsOrNull, seg, size, took, widthOf } from './row'
import type { Item, Row, Seg } from './row'
import { contextOf, minutesLeft, paceFact } from './session'

type Alert = {
  /** Names what the alert is about, so that open details stay with it and not with its place in the list. */
  id: string
  head: string
  short: string
  tail: string
  /** A wait on the person is a warning: red stays for what has failed or runs out. */
  isWarning?: boolean
  more: (Row | string)[]
}

const alert = (id: string, head: string, short: string, tail: string, more: (Row | string)[] = []): Alert => ({
  id,
  head,
  short,
  tail: flat(tail),
  more,
})

const textOf = (item: Alert) => (item.tail ? `${item.head}: ${item.tail}` : item.head)

const NARROW_WIDTH = 60

const LIMIT_ALERT_FROM = 90
const DISK_ALERT_BELOW = 0.05

const badge = (item: Alert, width: number, isShort: boolean): Seg[] => [
  { text: `${ICON.alert} ${padTo(isShort ? item.short : item.head, width)} `, color: COLORS.ink, back: item.isWarning ? COLORS.warn : COLORS.bad, bold: true },
  ...(item.tail ? [seg(` ${item.tail}`, TEXT)] : []),
]

/** A compiler error as the message first and the file after it, so that a cut costs the file: `A.cs(12,5): error CS0103: no such name`. */
const errorLine = (raw: string) => {
  const match = /^(\S+?)(?:\((\d+)(?:,\d+)?\)|:(\d+)(?::\d+)?)?:?\s+(?:error\s+)?CS\d{4}:?\s*(.*)$/.exec(flat(raw))
  if (!match) return flat(raw).replace(/ CS\d{4}\b:?/, '')
  const [, path, lineInParens, lineAfterColon, message] = match
  const line = lineInParens ?? lineAfterColon
  const file = `${(path ?? '').split(/[\\/]/).pop()}${line ? `:${line}` : ''}`
  return message ? `${message} · ${file}` : file
}

/** A wait on the person that has gone on a while stands first: everything else waits on it. */
const waitAlerts = (deck: Deck, now: number): Alert[] => {
  const { waiting } = deck.main
  if (!waiting || now - waiting.since < LONG_WAIT_MS) return []
  const { sentence } = waitWords(waiting.on)
  const tail = `for ${took(now - waiting.since)}, since ${hhmm(waiting.since)}`
  return [{ ...alert('waiting', sentence, 'Waits for you', tail, ['Answer it in the chat; the session goes on from there.']), isWarning: true }]
}

const memoryAlerts = (snap: Snap | null): Alert[] => {
  if (!snap || !isTight(snap) || !snap.commit) return []
  const [used, total] = snap.commit
  const biggest = snap.top[0]
  const holder = biggest ? `, ${biggest.name} holds ${size(biggest.bytes)}` : ''
  return [alert('memory', 'Memory is running out', 'Memory', `${size(used)} of ${size(total)} GB${holder}`, programs(snap))]
}

const unityAlerts = (unity: Unity | null | undefined): Alert[] => {
  if (!unity) return []
  return [
    ...(unity.state === 'dialog' ? [alert('unity-dialog', 'Unity waits for an answer', 'Unity waits', unity.detail)] : []),
    ...(unity.state === 'not responding' ? [alert('unity-stuck', 'Unity is not responding', 'Unity stuck', '')] : []),
    ...(unity.errors > 0
      ? [
          alert(
            'unity-errors',
            count(unity.errors, 'script error'),
            `${unity.errors} CS ${unity.errors === 1 ? 'error' : 'errors'}`,
            errorLine(unity.firstError),
            [unity.firstError, 'Unity keeps running the last scripts that compiled.'],
          ),
        ]
      : []),
  ]
}

const testAlerts = (runs: TestRun[], now: number): Alert[] =>
  runs
    .filter(run => run.failed > 0)
    .map(run =>
      alert(
        `tests-${run.name}`,
        `${count(run.failed, `${run.name} test`)} failed`,
        `${run.failed} failed`,
        run.names.join(', '),
        testMore(run, now),
      ),
    )

/** Claude Code compacts by itself where it knows its threshold; only without one the person has to act. */
const contextAlerts = (deck: Deck, snap: Snap | null): Alert[] => {
  const context = contextOf(deck)
  if (!context || context.compactAt || context.pct < context.badFrom) return []
  const percent = Math.round(context.pct)
  const left = minutesLeft(snap?.trend, context.room)
  return [alert('context', `Context is ${percent}% full`, `Context ${percent}%`, 'run /compact to make room', paceFact(left, 'full'))]
}

type LimitReading = { name: string; pct: number; resetsAt: number | null | undefined; lengthMs: number }

const limitAlerts = (deck: Deck, snap: Snap | null, now: number): Alert[] => {
  const claude = deck.usage.limits.flatMap((limit): LimitReading[] => {
    const name = limitName(limit.kind)
    if (!name) return []
    const reading = limitNow(limit, now)
    if (name === SPEND) return [{ name: 'Claude spend limit', pct: reading.pct, resetsAt: reading.resetsAt, lengthMs: 0 }]
    return [{ name: `Claude ${name}`, pct: reading.pct, resetsAt: reading.resetsAt, lengthMs: (name === '5 hours' ? 5 : 168) * HOUR }]
  })
  const codex = (snap?.codex?.limits ?? []).map((limit): LimitReading => {
    const reading = limitNow(limit, now)
    return { name: `Codex ${spanOf(limit.minutes)}`, pct: reading.pct, resetsAt: reading.resetsAt, lengthMs: limit.minutes * 60_000 }
  })
  return [...claude, ...codex]
    .filter(limit => limit.pct >= LIMIT_ALERT_FROM)
    .map(limit =>
      alert(
        `limit-${limit.name}`,
        limit.name,
        limit.name,
        `${Math.round(limit.pct)}% used`,
        limitMore(limit.pct, limit.resetsAt, limit.lengthMs, now),
      ),
    )
}

const diskAlerts = (snap: Snap | null): Alert[] =>
  (snap?.disks ?? [])
    .filter(disk => disk.free / disk.total < DISK_ALERT_BELOW)
    .map(disk =>
      alert(`disk-${disk.letter}`, `Disk ${disk.letter} has ${size(disk.free)} GB left`, `Disk ${disk.letter} ${size(disk.free)} GB`, ''),
    )

export const alertItems = (deck: Deck, snap: Snap | null, runs: TestRun[], now: number, width = Infinity): Item[] => {
  const alerts = [
    ...waitAlerts(deck, now),
    ...memoryAlerts(snap),
    ...unityAlerts(snap?.unity),
    ...testAlerts(runs, now),
    ...contextAlerts(deck, snap),
    ...limitAlerts(deck, snap, now),
    ...diskAlerts(snap),
  ]
  const isShort = width < NARROW_WIDTH
  const longest = Math.max(0, ...alerts.map(item => widthOf(isShort ? item.short : item.head)))
  return alerts.map(item => {
    const row = badge(item, longest, isShort)
    const saying = adds(row, width, [textOf(item)]) ? [textOf(item)] : []
    const details = adds(row, width, item.more) ? item.more : []
    return { key: `alert-${item.id}`, row, more: rowsOrNull([...saying, ...details]) }
  })
}
