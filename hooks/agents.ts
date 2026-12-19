import type { Codex, CodexRun, Unity } from '../types'
import type { Card, Deck } from './deck'
import type { HeadFace } from './face'
import { TEXT, LABEL, QUIET, TRACK, CLAUDE, CODEX, GOOD, ICON, COLORS, lookOf } from './look'
import { budget } from './bars'
import type { Grid } from './grid'
import { agoWord, limitMore, limitNow, passed, resets, spanOf } from './limits'
import { clock, sign } from './live'
import { adds, cut, dotted, fact, flat, hhmm, lead, lengthOf, padTo, rowsOrNull, seg, tokens, took, widthOf } from './row'
import type { Columns, Ink, Item, Row } from './row'
import { modelName } from './session'
import { tr } from './text'

export type Job = {
  more: () => (Row | string)[]
  id: string
  name: string
  depth: number
  state: 'running' | 'done' | 'failed' | 'stopped'
  startedAt: number
  endedAt: number | null
  contextTokens: number
  /** The last of the runs under one parent closes the branch. */
  isLastChild: boolean
}

const MOST_AGENTS = 6
const MOST_ENDED_AGENTS = 3
const MOST_CODEX_JOBS = 6
const DEEPEST_CODEX_RUN = 4
const MINUTES_PER_DAY = 1440
const TOOLS_SHOWN = 5

/** Codex reports its limits only while it works, so a number can be old. */
const STALE_LIMIT_MS = 2 * 60_000

export const agentsShown = (cards: Card[]) => {
  const running = cards.filter(card => card.endedAt === null).sort((a, b) => b.spawnedAt - a.spawnedAt)
  const ended = cards
    .filter(card => card.endedAt !== null)
    .sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || (b.endedAt ?? 0) - (a.endedAt ?? 0))
  const shown = [...running, ...ended.slice(0, MOST_ENDED_AGENTS)].slice(0, MOST_AGENTS)
  return { shown, hidden: cards.length - shown.length }
}

const cardState = (card: Card): Job['state'] => {
  if (card.endedAt === null) return 'running'
  return card.status === 'done' ? 'done' : 'failed'
}

/** An agent's part of every input token of the session; null before the session has any. */
const shareOf = (card: Card, sessionInput: number) =>
  sessionInput > 0 && card.sent > 0
    ? [fact(tr().agents.share, tr().agents.shareOf(Math.max(1, Math.round((card.sent * 100) / sessionInput))))]
    : []

export const jobOfCard = (card: Card, sessionInput = 0): Job => ({
  id: card.id,
  name: flat(card.description || card.type || tr().agents.agent),
  depth: 0,
  state: cardState(card),
  startedAt: card.spawnedAt,
  endedAt: card.endedAt,
  contextTokens: card.ctx,
  isLastChild: false,
  more: () => {
    const words = tr().agents
    return [
      ...(card.description ? [card.description] : []),
      ...(card.type || card.model ? [fact(words.kind, tr().common.list([card.type, card.model ? modelName(card.model) : ''].filter(Boolean)))] : []),
      fact(words.started, words.startedWith(hhmm(card.spawnedAt), card.steps, card.out > 0 ? tokens(card.out) : '')),
      ...shareOf(card, sessionInput),
      ...card.tools
        .slice(-TOOLS_SHOWN)
        .map((tool): Row => [
          seg(`${tool.isError ? ICON.failed : ICON.step} `, tool.isError ? COLORS.bad : QUIET),
          seg(flat(tool.text), tool.isError ? COLORS.bad : LABEL),
        ]),
      ...(card.answer ? [card.answer] : []),
    ]
  },
})

const jobOfRun = (run: CodexRun, depth: number): Job => ({
  id: run.id,
  name: flat(run.title),
  depth,
  state: run.status,
  startedAt: run.startedAt,
  endedAt: run.endedAt,
  contextTokens: run.ctx,
  isLastChild: false,
  more: () => {
    const words = tr().agents
    return [
      ...(run.title ? [run.title] : []),
      ...(run.model || run.effort ? [fact(words.model, tr().common.list([run.model, run.effort].filter(Boolean)))] : []),
      fact(words.started, hhmm(run.startedAt)),
      ...(run.cwd ? [fact(words.folder, run.cwd)] : []),
      ...(run.answer ? [run.answer] : []),
    ]
  },
})

/** Marks the last child among the jobs that are shown: a list that leaves some out ends its branches earlier. */
export const withLastChildren = (jobs: Job[]): Job[] =>
  jobs.map((job, index) => {
    const next = jobs.slice(index + 1).find(other => other.depth <= job.depth)
    return { ...job, isLastChild: next === undefined || next.depth < job.depth }
  })

export const jobsOfCodex = (runs: CodexRun[]): Job[] => {
  const isTop = (run: CodexRun) => run.parent === null || !runs.some(other => other.id === run.parent)
  const jobsOf = (list: CodexRun[], depth: number): Job[] =>
    [...list]
      .sort((a, b) => Number(b.status === 'running') - Number(a.status === 'running') || b.startedAt - a.startedAt)
      .flatMap(run => [
        jobOfRun(run, depth),
        ...(depth < DEEPEST_CODEX_RUN
          ? jobsOf(
              runs.filter(child => child.parent === run.id),
              depth + 1,
            )
          : []),
      ])
  return withLastChildren(jobsOf(runs.filter(isTop), 0).slice(0, MOST_CODEX_JOBS))
}

const SIGN_WIDTH = 3
const TIME_WIDTH = 7
const TOKENS_WIDTH = 7
const LEAST_LANE = 6
const LONGEST_LANE = 48
const LONGEST_IDLE_NAME = 30

export type Table = { lane: number; hasTokens: boolean; name: number; from: number }

/** Widths and the time span shared by both tables, so that their columns and lanes line up. A running job's name is shown whole:
 * where it would be cut, the lane shrinks first and leaves, then the tokens do; the time stays. The lane takes what the name leaves. */
export const tableOf = (jobs: Job[], now: number, width: number): Table => {
  const nameLength = (job: Job) => widthOf(job.name) + job.depth * 2
  const running = jobs.filter(job => job.state === 'running')
  const longestRunning = Math.max(...running.map(nameLength))
  const longestAny = Math.min(LONGEST_IDLE_NAME, Math.max(0, ...jobs.map(nameLength)))
  const wanted = Math.max(4, running.length > 0 ? longestRunning : longestAny)
  const free = width - SIGN_WIDTH - TIME_WIDTH - TOKENS_WIDTH - wanted - 2
  const lane = free < LEAST_LANE || jobs.length === 0 ? 0 : Math.min(LONGEST_LANE, free)
  const hasTokens = lane > 0 || width - SIGN_WIDTH - TIME_WIDTH - TOKENS_WIDTH >= wanted
  const from = Math.min(now, ...jobs.map(job => job.startedAt).filter(at => at > 0))
  const name = Math.max(1, width - SIGN_WIDTH - TIME_WIDTH - (hasTokens ? TOKENS_WIDTH : 0) - (lane > 0 ? lane + 2 : 0))
  return { lane, hasTokens, name, from }
}

const stateOf = (state: Job['state']): { sign: string; color: Ink; signInk: Ink } =>
  ({
    running: { sign: ICON.running, color: GOOD, signInk: GOOD },
    done: { sign: ICON.done, color: QUIET, signInk: GOOD },
    failed: { sign: ICON.failed, color: COLORS.bad, signInk: COLORS.bad },
    stopped: { sign: ICON.stopped, color: QUIET, signInk: QUIET },
  })[state]

const laneOf = (job: Job, table: Table, now: number): Row => {
  if (table.lane === 0) return []
  const { color } = stateOf(job.state)
  const span = Math.max(1, now - table.from)
  const start = Math.min(table.lane - 1, Math.floor(((Math.max(job.startedAt, table.from) - table.from) / span) * table.lane))
  const end = Math.min(table.lane, Math.max(start + 1, Math.ceil((((job.endedAt ?? now) - table.from) / span) * table.lane)))
  const still = [seg('─'.repeat(start), TRACK), seg('━'.repeat(end - start), color), seg('─'.repeat(table.lane - end), TRACK)].filter(
    cell => cell.text !== '',
  )
  if (job.state !== 'running') return [...still, seg('  ')]
  const props = { from: start, to: end, width: table.lane, color, light: TEXT, glyph: '━', look: lookOf() }
  return [{ live: 'lane', key: `lane-${job.id}`, width: table.lane, props, still }, seg('  ')]
}

const timeCell = (job: Job, now: number): Row[number] => {
  if (job.startedAt <= 0) return seg(' '.repeat(TIME_WIDTH))
  if (job.state === 'running') return clock(job.id, job.startedAt, now, TIME_WIDTH, TEXT)
  return seg(took((job.endedAt ?? now) - job.startedAt).padStart(TIME_WIDTH), QUIET)
}

export const jobItem = (job: Job, table: Table, now: number): Item => {
  const { sign: glyph, color, signInk } = stateOf(job.state)
  const isRunning = job.state === 'running'
  const branch = job.isLastChild ? ICON.child : ICON.childMid
  const indent = job.depth > 0 ? `${'  '.repeat(job.depth - 1)}${branch} ` : ''
  const stateSign = isRunning ? sign(job.id, glyph, signInk) : sign(`${job.id}-${job.state}`, glyph, signInk, 'flash')
  const name = padTo(`${indent}${cut(job.name, table.name - widthOf(indent))}`, table.name + 1)
  const row: Row = [
    stateSign,
    seg(` ${name}`, isRunning ? TEXT : color, isRunning),
    ...laneOf(job, table, now),
    timeCell(job, now),
    ...(table.hasTokens ? [seg((job.contextTokens > 0 ? tokens(job.contextTokens) : '').padStart(TOKENS_WIDTH), QUIET)] : []),
  ]
  // The title is no news where the row shows it whole.
  const more = job.more().filter(line => adds(row, lengthOf(row), [line]))
  const { id, state, depth, startedAt, endedAt, contextTokens } = job
  return { key: `job-${id}`, row, more: rowsOrNull(more), face: { kind: 'job', id, name: job.name, state, depth, startedAt, endedAt, contextTokens } }
}

export const codexRows = (codex: Codex, now: number, grid: Grid): Columns => {
  const [first, second] = codex.limits.map((limit): Item => {
    const reading = limitNow(limit, now)
    const words = tr().agents
    const lengthMs = limit.minutes * 60_000
    const reported: Row[] = limit.at ? [fact(words.reported, words.ago(agoWord(now - limit.at)))] : []
    const key = `codex-${limit.minutes}`
    const isOld = limit.at !== undefined && now - limit.at > STALE_LIMIT_MS
    const details = reading.isReset ? [seg(words.reset, QUIET)] : resets(reading.resetsAt, now)
    const more = reading.isReset
      ? [fact(words.window, tr().limits.ended), ...reported]
      : [...limitMore(reading.pct, reading.resetsAt, lengthMs, now), ...reported]
    return {
      key,
      ...budget(
        {
          key,
          icon: limit.minutes > MINUTES_PER_DAY ? 'days' : 'hours',
          name: spanOf(limit.minutes),
          pct: reading.pct,
          details,
          isQuiet: reading.isReset || isOld,
          own: CODEX,
          mark: passed(reading.resetsAt, lengthMs, now),
        },
        grid,
      ),
      more: rowsOrNull(more),
    }
  })
  return { left: first ? [first] : [], right: second ? [second] : [] }
}

export const codexHead = (codex: Codex, running: number, now: number): HeadFace => {
  const reportedAt = Math.max(0, ...codex.limits.map(limit => limit.at ?? 0))
  const words = tr().agents
  const old: Row[] = reportedAt > 0 && now - reportedAt > STALE_LIMIT_MS ? [[seg(words.limitsOld(agoWord(now - reportedAt)), QUIET)]] : []
  const activity = running > 0 ? seg(tr().common.running(running), GOOD) : seg(words.idle, QUIET)
  return { notes: [[activity], ...old, ...(codex.model ? [[seg(codex.model, QUIET)]] : []), ...(codex.effort ? [[seg(codex.effort, QUIET)]] : [])] }
}

export const codexState = (codex: Codex, running: number, room: number, now: number): Row => dotted(codexHead(codex, running, now).notes, room)

const WAITING_STATES = ['ready', 'dialog', 'not responding', 'paused']

const unityColor = (state: string): Ink => {
  if (state === 'paused') return QUIET
  return state === 'dialog' || state === 'not responding' ? COLORS.bad : GOOD
}

/** The editor's state in words; one the catalogue does not name is shown as the reader gave it. */
const stateWord = (state: string) => {
  const states: Record<string, string> = tr().agents.unityStates
  return Object.prototype.hasOwnProperty.call(states, state) ? (states[state] ?? state) : state
}

const unityText = (unity: Unity, detail: string) =>
  unity.state === 'dialog' ? tr().agents.waitsForAnswer : `${stateWord(unity.state)}${detail ? ` ${detail}` : ''}`

/** What stands beside the editor's state. */
const unityNotes = (unity: Unity): Row[] => [
  ...(unity.errors > 0 ? [] : [[seg(tr().agents.noErrors, QUIET)]]),
  ...(unity.scene ? [[seg(unity.scene, QUIET), ...(unity.isDirty ? [seg(ICON.dirty, TEXT, true)] : [])]] : []),
]

export const unityHead = (unity: Unity): HeadFace =>
  unity.state === 'closed'
    ? { notes: [[seg(tr().agents.closed, QUIET)]] }
    : { notes: [[seg(unityText(unity, flat(unity.detail)), unityColor(unity.state))], ...unityNotes(unity)] }

export const unityState = (unity: Unity, room: number): Row => {
  if (unity.state === 'closed') return [seg(`${ICON.idle} ${tr().agents.closed}`, QUIET)]
  const color = unityColor(unity.state)
  const isWaiting = WAITING_STATES.includes(unity.state)
  const stateSign = isWaiting
    ? seg(unity.state === 'paused' ? ICON.paused : ICON.running, color)
    : sign('unity', ICON.running, color, unity.state === 'playing' ? 'breathe' : 'spin')
  return dotted([[stateSign, seg(` ${unityText(unity, cut(unity.detail, 20))}`, color)], ...unityNotes(unity)], room)
}

const ADVISOR_NAME_WIDTH = 12

/** The advisor by the label set for it; the default label is said in the pane's language. */
const advisorName = (label?: string) =>
  label && label.toLowerCase() !== 'advisor' ? flat(`${label.charAt(0).toUpperCase()}${label.slice(1).toLowerCase()}`) : tr().sections.advisor

export const advisorItem = (deck: Deck, label?: string): Item[] => {
  const { consults, lastAdvice } = deck.architect
  if (consults.length === 0) return []
  const isThinking = consults.some(consult => consult.endAt === null)
  const advice = isThinking ? tr().sections.thinking : flat(lastAdvice) || tr().sections.onCall
  const name = advisorName(label)
  const value = [seg(advice, QUIET)]
  const row = [...lead(ICON.advisor, cut(name, ADVISOR_NAME_WIDTH), isThinking ? CLAUDE : QUIET), ...value]
  return [{ key: 'advisor', row, more: () => [advice], face: { kind: 'fact', icon: 'advisor', name, value } }]
}
