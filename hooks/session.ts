import type { Snap, Trend } from '../types'
import type { Deck } from './deck'
import { TEXT, LABEL, QUIET, CLAUDE, GOOD, ICON, COLORS, moon } from './look'
import { budget, pairOf } from './bars'
import type { Grid } from './grid'
import { cacheShare, contextFill, waitWords } from './core'
import { agoWord, ENDED, HOUR, limitMore, limitName, limitNow, passed, recentFact, resets, SPEND } from './limits'
import { clock, shimmer, sign } from './live'
import {
  count,
  cut,
  dotted,
  fact,
  hhmm,
  lead,
  LEAD_WIDTH,
  lengthOf,
  moreOf,
  present,
  RED_FROM,
  rowsOrNull,
  seg,
  tokens,
  took,
  usd,
} from './row'
import type { Columns, Ink, Item, Row } from './row'

const ACCESS_MORE: Record<string, string> = {
  acceptEdits: 'Commands still ask first.',
  auto: 'A classifier approves safe actions and asks you about the rest.',
  bypassPermissions: 'Only the deny rules of the settings stop it.',
}

const accessOf = (mode: string): [string, Ink] | undefined =>
  (
    ({
      default: ['asks first', GOOD],
      plan: ['plan only', GOOD],
      acceptEdits: ['edits without asking', COLORS.warn],
      auto: ['auto', COLORS.warn],
      dontAsk: ['allowed tools only', GOOD],
      bypassPermissions: ['full access', COLORS.warn],
    }) as Record<string, [string, Ink]>
  )[mode]

export const modelName = (id: string) => {
  const match = /claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?!\d)/i.exec(id)
  const [, family, major, minor] = match ?? []
  if (!family) return id
  return `${family.charAt(0).toUpperCase()}${family.slice(1)} ${major}${minor ? `.${minor}` : ''}`
}

const turnTail = (deck: Deck, isShort: boolean): Row[] => {
  const { isRunning } = deck.main
  const turn = isRunning ? deck.turn : deck.receipt
  if (!turn) return []
  const cost = !isRunning && deck.receipt?.costDelta ? [[seg(`+${usd(deck.receipt.costDelta)}`, QUIET)]] : []
  return [
    ...(turn.errors > 0 ? [[seg(isShort ? `${turn.errors} failed` : count(turn.errors, 'failed call'), COLORS.bad)]] : []),
    ...(turn.edits > 0 ? [[seg(count(turn.edits, 'edit'), QUIET)]] : []),
    ...cost,
  ]
}

/** While the session waits on the person the heading says so in the colour of a warning, with how long it has waited. */
const waitHeading = (waiting: NonNullable<Deck['main']['waiting']>, now: number, isShort: boolean): Row[] => {
  const time: Row = [seg(' '), clock('wait', waiting.since, now, took(now - waiting.since + 60_000).length, COLORS.warn)]
  const what = waitWords(waiting.on).short
  return [[sign('wait', ICON.pending, COLORS.warn), seg(' '), seg(isShort ? 'waits' : 'waits for you', COLORS.warn), ...time], [seg(what, TEXT)]]
}

const turnHeading = (deck: Deck, now: number, isShort: boolean): Row[] => {
  if (deck.main.waiting) return waitHeading(deck.main.waiting, now, isShort)
  if (!deck.main.isRunning) {
    const last = deck.receipt ? [[seg(`last turn ${took(deck.receipt.durationMs)}`, QUIET)]] : []
    // The main thread rests, but agents in the background may not: idle alone would say all is still.
    const agents = deck.agents.filter(card => card.status === 'running').length
    const background = agents > 0 ? [[seg(isShort ? `${agents} running` : `${count(agents, 'agent')} running`, TEXT)]] : []
    return [[seg(`${ICON.idle} idle`, QUIET)], ...background, ...last, ...turnTail(deck, isShort)]
  }
  const since = deck.turn.startedAt
  const time: Row = since > 0 ? [seg(' '), clock('turn', since, now, took(now - since + 60_000).length, GOOD)] : []
  return [[sign('turn', ICON.running, GOOD), seg(' '), shimmer('turn-word', 'working', GOOD), ...time], ...turnTail(deck, isShort)]
}

export const working = (deck: Deck, now: number, room: number): Row => {
  const full = dotted(turnHeading(deck, now, false), room)
  return lengthOf(full) >= lengthOf(dotted(turnHeading(deck, now, false), 999)) ? full : dotted(turnHeading(deck, now, true), room)
}

/** The gauge of the context: the percent is of the window, the colour follows the fill at which Claude Code compacts by itself. */
export const contextOf = (deck: Deck) => {
  const { pct, window } = contextFill(deck.usage)
  const used = deck.usage.tokens
  if (used === null || pct === null) return null
  const compactAt = deck.usage.compactAt !== null && deck.usage.compactAt > 0 ? deck.usage.compactAt : null
  const badFrom = compactAt ? (compactAt / window) * 100 : RED_FROM
  return { used, room: window, pct, compactAt, badFrom, warnFrom: badFrom - 10 }
}

export const minutesLeft = (trend: Trend | undefined, goal: number): number | null => {
  const first = trend?.context[0]
  const last = trend?.context[trend.context.length - 1]
  if (!first || !last || last.at - first.at < 180_000 || last.tokens <= first.tokens) return null
  return Math.max(0, ((goal - last.tokens) / (last.tokens - first.tokens)) * (last.at - first.at)) / 60_000
}

const timeWord = (minutes: number) => (minutes < 60 ? `${Math.round(minutes)} min` : `${Math.round(minutes / 60)} h`)

export const paceFact = (minutes: number | null, verb: 'compacts' | 'full'): Row[] =>
  minutes !== null && minutes < 600 ? [fact('At this pace', `${verb} in about ${timeWord(minutes)}`)] : []

const MOST_PARTS = 5
const PART_NAME_WIDTH = 13

/** What fills the context, the biggest first, the rest summed: the breakdown estimates it, so it says so. */
const partsFacts = (usage: Deck['usage'], room: number): (Row | string)[] => {
  const { parts } = usage
  if (parts.length === 0) return []
  const shown = parts.slice(0, MOST_PARTS)
  const rest = parts.slice(MOST_PARTS).reduce((sum, part) => sum + part.tokens, 0)
  const share = (amount: number) => (room > 0 ? `  ${Math.round((amount * 100) / room)}%` : '')
  const lines = [...shown.map(part => ({ name: part.name, tokens: part.tokens })), ...(rest > 0 ? [{ name: 'The rest', tokens: rest }] : [])]
  return ['What fills it, estimated:', ...lines.map(line => fact(cut(line.name, PART_NAME_WIDTH), `${tokens(line.tokens)}${share(line.tokens)}`))]
}

const compactedFact = (usage: Deck['usage']): Row[] => {
  if (usage.compactions <= 0) return []
  const estimate = usage.isCompactEstimate ? ' (estimated)' : ''
  const last = usage.lastCompactAt ? `, last at ${hhmm(usage.lastCompactAt)}` : ''
  return [fact('Compacted', `${count(usage.compactions, 'time')}${estimate}${last}`)]
}

export const contextItem = (deck: Deck, grid: Grid, trend?: Trend): Item | null => {
  const context = contextOf(deck)
  if (!context) return null
  const { used, room, compactAt } = context
  const left = minutesLeft(trend, compactAt ?? room)
  const spaceFacts = compactAt
    ? [fact('Compacts at', tokens(compactAt)), fact('To compaction', tokens(Math.max(0, compactAt - used)))]
    : [fact('Free', `${tokens(Math.max(0, room - used))} tokens`)]
  return {
    key: 'context',
    row: budget(
      {
        key: 'context',
        icon: moon(context.pct),
        name: 'Context',
        pct: context.pct,
        details: pairOf(tokens(used), tokens(room)),
        own: CLAUDE,
        warn: context.warnFrom,
        bad: context.badFrom,
      },
      grid,
    ),
    more: () => [
      ...spaceFacts,
      ...paceFact(left, compactAt ? 'compacts' : 'full'),
      ...(room < deck.usage.window ? [fact('Model window', tokens(deck.usage.window))] : []),
      ...compactedFact(deck.usage),
      ...partsFacts(deck.usage, room),
    ],
  }
}

type Place = NonNullable<Snap['place']>

export const isDirty = (place: Place) => (place.changed ?? 0) > 0

const newWord = (changed: number, newFiles: number) => {
  if (changed > 0) return 'new'
  return newFiles === 1 ? 'new file' : 'new files'
}

const moreLine = (all: number, shown: number): string[] => (all > shown ? [`and ${all - shown} more`] : [])

export const gitItem = (place: Place, room: number): Item | null => {
  if (!place.branch || place.changed === null) return null
  const ahead = place.ahead ?? 0
  const parts = [
    { amount: place.changed, sign: ICON.changed, word: 'changed' },
    { amount: place.new, sign: ICON.fresh, word: newWord(place.changed, place.new) },
    { amount: ahead, sign: ICON.push, word: 'to push' },
    { amount: place.behind, sign: ICON.pull, word: 'to pull' },
  ].filter(part => part.amount > 0)
  const worded = dotted(
    parts.map(part => [seg(String(part.amount), TEXT), seg(` ${part.word}`, QUIET)]),
    999,
  )
  const signed = parts.flatMap((part, i): Row => [seg(`${i > 0 ? '  ' : ''}${part.sign}`, QUIET), seg(String(part.amount), TEXT)])
  const summary = [...(place.changed ? [`${place.changed} changed`] : []), ...(place.new > 0 ? [`${place.new} new`] : [])].join(', ')
  const uncommitted =
    place.files.length > 0
      ? [
          fact('Not committed', summary),
          ...place.files.map(file => `· ${file}`),
          ...moreLine(place.changed + place.new, place.files.length),
        ]
      : []
  const unpushed =
    place.toPush.length > 0
      ? [fact('To push', count(ahead, 'commit')), ...place.toPush.map(commit => `· ${commit}`), ...moreLine(ahead, place.toPush.length)]
      : []
  const lines: (Row | string)[] = [...uncommitted, ...unpushed, ...(ahead > 0 && place.upstream ? [fact('Pushes to', place.upstream)] : [])]
  const clean = place.ahead === null ? 'all committed' : 'all pushed'
  const summaryRow = parts.length === 0 ? [seg(clean, QUIET)] : lengthOf(worded) <= room ? worded : signed
  return { key: 'git', row: [...lead(ICON.git, 'Git'), ...summaryRow], more: rowsOrNull(lines) }
}

/** Limits come with each response of this session; past this, other sessions may have used more meanwhile. */
const STALE_LIMITS_MS = 10 * 60_000

const SPEND_NOTE = "The gateway's estimate from token counts, not a bill."

const limitIcon = (name: string, lengthMs: number) => {
  if (name === SPEND) return ICON.cost
  return lengthMs > 24 * HOUR ? ICON.days : ICON.hours
}

/** `lengthMs` 0: a window of no known length, the gateway's spend limit, with no pace to measure. */
const limitItem = (deck: Deck, grid: Grid, now: number, name: string, lengthMs: number): Item | null => {
  const limit = deck.usage.limits.find(candidate => limitName(candidate.kind) === name)
  if (!limit) return null
  const key = `claude-${name}`
  const reading = limitNow(limit, now)
  const { limitsAt } = deck.usage
  const isStale = limitsAt !== null && now - limitsAt > STALE_LIMITS_MS
  const asOf = isStale ? [fact('Reading', `at ${hhmm(limitsAt)}, ${agoWord(now - limitsAt)} ago; other sessions may have used more`)] : []
  const trail = deck.usage.limitTrail[limit.kind] ?? []
  const pace = lengthMs > 0 ? recentFact(trail, reading.pct, reading.resetsAt, now) : []
  const note = name === SPEND ? [SPEND_NOTE] : []
  const lines = reading.isReset ? [fact('Window', ENDED)] : [...limitMore(reading.pct, reading.resetsAt, lengthMs, now), ...pace]
  const details = (() => {
    if (reading.isReset) return [seg('reset', QUIET)]
    return isStale ? [seg(`as of ${hhmm(limitsAt)}`, QUIET)] : resets(reading.resetsAt, now)
  })()
  return {
    key,
    more: rowsOrNull([...lines, ...asOf, ...note]),
    row: budget(
      {
        key,
        icon: limitIcon(name, lengthMs),
        name,
        pct: reading.pct,
        details,
        own: CLAUDE,
        mark: lengthMs > 0 ? passed(reading.resetsAt, lengthMs, now) : null,
      },
      grid,
    ),
  }
}

const lastTurnWord = (receipt: NonNullable<Deck['receipt']>) => {
  const cost = receipt.costDelta ? `${usd(receipt.costDelta)}, ` : ''
  return `${cost}${took(receipt.durationMs)}, ${count(receipt.edits, 'edit')}, ${count(receipt.errors, 'error')}`
}

const percentWord = (share: number | null) => (share === null ? null : `${Math.round(share)}%`)

/** How much of the input the prompt cache served, and whether it is warm: a cold cache sends the whole context again at full price. */
const cacheFacts = (deck: Deck, now: number): Row[] => {
  const session = percentWord(cacheShare(deck.main.input))
  if (session === null) return []
  const lastTurn = deck.receipt ? percentWord(cacheShare(deck.receipt.input)) : null
  const share = lastTurn ? `${session} this session, ${lastTurn} last turn` : `${session} this session`
  const { warmUntil, ttl, missedFor } = deck.usage.cache
  const warm = warmUntil !== null && warmUntil > now ? [fact('Cache warm', `until ${hhmm(warmUntil)}${ttl ? `, kept ${ttl}` : ''}`)] : []
  const missed = missedFor.length > 0 ? [fact('Last miss', missedFor.map(cause => cause.replace(/_/g, ' ')).join(', '))] : []
  return [fact('From cache', `${share} of the input`), ...warm, ...missed]
}

const costItem = (deck: Deck, room: number, now: number): Item | null => {
  const { costUsd } = deck.usage
  const parts: Row[] = [
    ...(costUsd !== null ? [[seg(usd(costUsd), TEXT)]] : []),
    ...(deck.main.steps > 0 ? [[seg(count(deck.main.steps, 'request'), QUIET)]] : []),
  ]
  if (parts.length === 0) return null
  const last = deck.receipt
  const row: Row = [...lead(ICON.cost, 'Cost'), ...dotted(parts, room)]
  const isCut = lengthOf(dotted(parts, 999)) > room
  const lastTurn = last ? [fact('Last turn', lastTurnWord(last))] : []
  const session = fact('This session', `${usd(costUsd ?? 0)} for ${count(deck.main.steps, 'request')}`)
  return { key: 'cost', row, more: moreOf(row, room + LEAD_WIDTH, [...(isCut ? [session] : []), ...lastTurn, ...cacheFacts(deck, now)]) }
}

const modelItem = (deck: Deck, grid: Grid): Item | null => {
  const { model, effort, speed } = deck.main
  if (!model) return null
  const row: Row = [...lead(ICON.model, 'Model'), seg(modelName(model)), ...(effort ? [seg(' '), seg(`· ${effort}`, LABEL)] : [])]
  const firstToken = speed ? [fact('First token', `after ${(speed.ttftMs / 1000).toFixed(1)} s`)] : []
  return { key: 'model', row, more: moreOf(row, grid.half, [fact('Model', model.replace(/^claude-/, '')), ...firstToken]) }
}

const accessItem = (deck: Deck): Item | null => {
  const access = accessOf(deck.main.mode)
  if (!access) return null
  const [word, color] = access
  const note = ACCESS_MORE[deck.main.mode]
  return {
    key: 'access',
    row: [...lead(color === GOOD ? ICON.locked : ICON.unlocked, 'Access', color), seg(word)],
    more: note ? () => [note] : null,
  }
}

/** The project, branch, git and access rows. `isShort`: there is no room for the row of git, so a star by the branch says that
 * something is not committed. */
const placeItems = (deck: Deck, snap: Snap | null, grid: Grid, isShort: boolean): (Item | null)[] => {
  const room = grid.half - LEAD_WIDTH
  const place = snap?.place
  if (!place) return [accessItem(deck)]
  const project: Row = [...lead(ICON.project, 'Project'), seg(cut(place.folder, room))]
  const star = isShort && isDirty(place) ? [seg(ICON.dirty, TEXT, true)] : []
  const branch: Row | null = place.branch ? [...lead(ICON.branch, 'Branch'), seg(cut(place.branch, room - 1)), ...star] : null
  const branchLines = [
    ...(place.branch.length > room - 1 ? [place.branch] : []),
    ...(place.lastCommit ? [fact('Last commit', place.lastCommit)] : []),
  ]
  return [
    { key: 'project', row: project, more: moreOf(project, grid.half, [place.root]) },
    branch ? { key: 'branch', row: branch, more: rowsOrNull(branchLines) } : null,
    isShort ? null : gitItem(place, room),
    accessItem(deck),
  ]
}

/** The limits by name, for the strip above the prompt: each is null where Claude Code has not reported it. */
export const limitItems = (deck: Deck, grid: Grid, now: number) => ({
  fiveHours: limitItem(deck, grid, now, '5 hours', 5 * HOUR),
  sevenDays: limitItem(deck, grid, now, '7 days', 168 * HOUR),
  spend: limitItem(deck, grid, now, SPEND, 0),
})

export const sessionRows = (deck: Deck, snap: Snap | null, now: number, grid: Grid, isShort = false): Columns => ({
  left: present([
    contextItem(deck, grid, snap?.trend),
    limitItem(deck, grid, now, '5 hours', 5 * HOUR),
    limitItem(deck, grid, now, '7 days', 168 * HOUR),
    limitItem(deck, grid, now, SPEND, 0),
    costItem(deck, grid.half - LEAD_WIDTH, now),
  ]),
  right: present([modelItem(deck, grid), ...placeItems(deck, snap, grid, isShort)]),
})
