import { expect, test } from 'claude-code/testing'

import { advisorItem, codexHead, codexRows, jobItem, jobOfCard, jobsOfRuns, tableOf, unityHead } from '../hooks/agents'
import { alertItems } from '../hooks/alerts'
import { chart, chartFaces, pictureChart, tallChart } from '../hooks/charts'
import { deckOf } from '../hooks/deck'
import type { Face } from '../hooks/face'
import { gridOf } from '../hooks/grid'
import { logItem, logItems } from '../hooks/log'
import { resets } from '../hooks/limits'
import { COLORS, ICON, PALETTES, setLook } from '../hooks/look'
import { machineRows } from '../hooks/machine'
import { checkItem, testItem } from '../hooks/results'
import { DETAILS_WIDTH, fitRow, isLive, lengthOf, mix, widthOf } from '../hooks/row'
import type { Columns, Item, Row } from '../hooks/row'
import { contextItem, limitItems, sessionRows, statusOf } from '../hooks/session'
import { LANGUAGES, setLanguage, tr } from '../hooks/text'

const GB = 1024 ** 3
const MIN = 60_000
const HOUR = 60 * MIN
/** Noon of a Friday where the test runs, so that the times of day below hold in every time zone. */
const NOW = new Date(2026, 11, 18, 12, 0).getTime()

const LONG_BRANCH = 'feature/a-very-long-branch-name-that-cannot-fit'
const card = (id: string, over = {}) => ({
  id, type: 'general-purpose', model: 'claude-opus-5-5', description: `Task ${id}`, status: 'running', spawnedAt: NOW - 3 * MIN, endedAt: null,
  ctx: 84_000, out: 1, sent: 0, steps: 12, lastStop: null, tools: [], answer: '', ...over,
})
const LOG = [
  { at: NOW - 2 * MIN, who: 'you', text: 'go on', agentId: null, kind: 'info' },
  { at: NOW - MIN, who: 'main', text: 'Read → src/lamp.py', agentId: null, kind: 'info' },
  { at: NOW - MIN, who: 'main', text: 'Bash failed', agentId: null, kind: 'error' },
  { at: NOW, who: 'Keeper A', text: 'finished', agentId: 'a', kind: 'done' },
  { at: NOW, who: 'main', text: 'advisor: before a plan', agentId: null, kind: 'consult' },
  { at: NOW, who: 'main', text: 'advisor: before a plan', agentId: null, kind: 'consult' },
]
const USAGE = {
  tokens: 298_000, window: 1_000_000, compactWindow: 400_000, costUsd: 12.3,
  limits: [
    { kind: 'five_hour', pct: 31, resetsAt: NOW + 90 * MIN },
    { kind: 'seven_day', pct: 61, resetsAt: NOW + 2 * 24 * HOUR },
    { kind: 'spend', pct: 12 },
  ],
}
const DECK = {
  main: { model: 'claude-opus-5-5', effort: 'high', steps: 214, isRunning: true },
  usage: USAGE,
  gate: {
    recent: [
      { verdict: 'rule', detail: 'Read → a', at: NOW },
      { verdict: 'cleared', detail: 'Bash → ls', at: NOW },
      { verdict: 'deny', detail: 'Bash → rm -rf /', at: NOW },
    ],
    totals: { file: { rule: 10, ask: 1, cleared: 2, deny: 0 }, shell: { rule: 200, ask: 0, cleared: 0, deny: 2 } },
  },
  agents: [card('a'), card('b', { status: 'done', endedAt: NOW - MIN }), card('c', { status: 'error', endedAt: NOW - MIN })],
  turn: { startedAt: NOW - 4 * MIN, edits: 6, errors: 2 },
  log: LOG,
}
const deckWith = (over: Record<string, unknown> = {}) => deckOf({ ...DECK, ...over })
const runOf = (id: string, over = {}) => ({
  id, parent: null, title: `Run ${id}`, status: 'running', startedAt: NOW - 2 * MIN, endedAt: null, ctx: 74_000, model: 'gpt-6.1-sol', effort: 'high',
  cwd: '', answer: '', window: 0, sent: 0, cached: 0, out: 0, tools: [], ...over,
})
const CODEX = {
  model: 'gpt-6.1-sol',
  effort: 'high',
  limits: [
    { pct: 22, resetsAt: NOW + HOUR, minutes: 300, at: NOW - MIN },
    { pct: 26, resetsAt: NOW + 24 * HOUR, minutes: 10_080, at: NOW - 30 * MIN },
  ],
  runs: [runOf('c1'), runOf('c2', { parent: 'c1', status: 'stopped', endedAt: NOW - MIN })],
}
const PLACE = {
  root: 'C:\\code\\lighthouse', folder: 'lighthouse', branch: LONG_BRANCH, lastCommit: 'Lamp room', changed: 24, new: 3, files: ['a.py'], ahead: 2, behind: 1,
  upstream: 'origin/feature', toPush: ['Fix tide table'],
}
const UNITY = { state: 'dialog', detail: 'Scene(s) Have Been Modified', scene: 'Game', isDirty: true, version: '', errors: 0, firstError: '', test: null }
const SNAP: any = {
  trend: { n: 5, cpu: [10, 97.4, 20, 30, 40.4], gpu: [5, 6, 7, 8, 91], context: [] },
  ram: [18 * GB, 32 * GB],
  commit: [25 * GB, 80 * GB],
  cpu: 40.4,
  threads: 32,
  gpu: { pct: 91, temp: 81, watts: 120.4, vram: [7 * GB, 8 * GB] },
  disks: [{ letter: 'C', free: 221 * GB, total: 700 * GB }, { letter: 'D', free: 40 * GB, total: 1000 * GB }],
  top: [{ name: 'Blender', count: 3, bytes: 7 * GB }],
  place: PLACE,
  unity: null,
  codex: CODEX,
  gemini: null,
  error: null,
}
const RUN = { name: 'A very long name of tests', passed: 4377, failed: 2, skipped: 3, seconds: 169.6, at: NOW - HOUR, names: ['Prices_never_negative'] }
const WIDTHS = [24, 40, 62, 120]

const plain = (row: Row) => row.map(piece => (isLive(piece) ? piece.still.map(cell => cell.text).join('') : piece.text)).join('')
const texts = (rows: Row[]) => rows.map(plain)
const colourOf = (row: Row) => {
  const [first] = row
  return first && !isLive(first) ? first.color : undefined
}
const both = ({ left, right }: Columns) => [...left, ...right]
const named = (items: Item[], key: string): Item => {
  const item = items.find(candidate => candidate.key === key)
  if (!item) throw new Error(`no item ${key} among ${items.map(candidate => candidate.key).join(', ')}`)
  return item
}
const faceOf = <K extends Face['kind']>(item: Item, kind: K) => {
  if (item.face?.kind !== kind) throw new Error(`${item.key} has the face ${item.face?.kind}, not ${kind}`)
  return item.face as Extract<Face, { kind: K }>
}
/** A face with its row as words, to compare whole. */
const said = <T extends { detail: Row; whole?: Row }>({ detail, whole, ...rest }: T) =>
  ({ ...rest, detail: plain(detail), ...(whole ? { whole: plain(whole) } : {}) })
/** What a row shows in its place. */
const shownIn = (item: Item, width: number) => plain(fitRow(item.row, width))

const jobsOf = (deck: ReturnType<typeof deckOf>) => [...deck.agents.map(agent => jobOfCard(agent)), ...jobsOfRuns(CODEX.runs as never)]

const consult = (endAt: number | null) => ({
  consults: [{ id: 'x', at: NOW, endAt, moment: 'error repeats', via: 'a' }],
  lastAdvice: 'Try\n the  smaller step',
})

/** Every item a card is drawn from. */
const everyItem = (width: number): Item[] => {
  const deck = deckWith()
  const grid = gridOf(width)
  const jobs = jobsOf(deck)
  const table = tableOf(jobs, NOW, width)
  const checks = checkItem(deck, width, grid)
  const broken = { ...UNITY, errors: 2, firstError: 'A.cs:12 CS0103 no such name' }
  return [
    ...both(sessionRows(deck, SNAP, NOW, grid)),
    ...both(sessionRows(deck, { ...SNAP, place: { ...PLACE, branch: '' } }, NOW, grid)),
    ...both(sessionRows(deck, SNAP, NOW, grid, true)),
    ...both(machineRows(SNAP, grid)),
    ...both(machineRows(SNAP, grid, true)),
    ...both(codexRows(CODEX as never, NOW, grid)),
    ...jobs.map(job => jobItem(job, table, NOW)),
    ...logItems(deck.log, width),
    ...logItems(deck.log, width).flatMap(item => (item.whole ? [item.whole] : [])),
    ...alertItems(deck, { ...SNAP, commit: [79 * GB, 80 * GB], unity: broken }, [RUN], NOW, width),
    ...(checks ? [checks] : []),
    testItem(RUN, NOW, width),
    ...advisorItem(deckOf({ architect: consult(NOW) })),
  ]
}

test('every item has a face, of every kind but the chart, in each language and at each width', () => {
  for (const language of LANGUAGES) {
    setLanguage(language)
    for (const width of WIDTHS) {
      const items = everyItem(width)
      expect([language, width, items.length > 45]).toEqual([language, width, true])
      expect([language, width, items.filter(item => !item.face).map(item => item.key)]).toEqual([language, width, []])
      expect([...new Set(items.map(item => item.face?.kind))].sort()).toEqual(['alert', 'checks', 'disks', 'fact', 'gauge', 'job', 'log', 'test'])
    }
  }
  setLanguage('en')
})

test('a face is the same at every width: nothing in it is cut, padded or dropped for room', () => {
  const facesAt = (width: number) => everyItem(width).map(item => [item.key, item.face])
  const wide = facesAt(300)
  expect(wide.length).toBeGreaterThan(45)
  for (const width of WIDTHS) expect(facesAt(width)).toEqual(wide)
  const strings: string[] = []
  const collect = (value: unknown): void => {
    if (typeof value === 'string') strings.push(value)
    else if (value && typeof value === 'object') Object.values(value).forEach(collect)
  }
  collect(wide.map(([, face]) => face))
  expect(strings.length).toBeGreaterThan(200)
  expect(strings.filter(text => text.includes('…') || /  $|[\u0000-\u001f]/.test(text))).toEqual([])
})

test('the gauges of the session say their number, their pace and the words under it', () => {
  const items = both(sessionRows(deckWith(), SNAP, NOW, gridOf(62)))
  const gauge = (key: string) => said(faceOf(named(items, key), 'gauge'))
  const own = COLORS.claude
  expect(gauge('context')).toEqual({ kind: 'gauge', icon: 'context', name: 'Context', pct: 75, own, ink: own, mark: null, detail: '298k / 400k' })
  expect(gauge('claude-5 hours')).toEqual({ kind: 'gauge', icon: 'hours', name: '5 hours', pct: 31, own, ink: own, mark: 70, detail: '→ 13:30', whole: '→ 13:30, in 90 min' })
  const week = gauge('claude-7 days')
  expect({ ...week, mark: Math.round(week.mark ?? 0) }).toEqual({
    kind: 'gauge', icon: 'days', name: '7 days', pct: 61, own, ink: own, mark: 71, detail: '→ Sun 12:00', whole: '→ Sun 12:00, in 2 d',
  })
  expect(gauge('claude-Spend')).toEqual({ kind: 'gauge', icon: 'cost', name: 'Spend', pct: 12, own, ink: own, mark: null, detail: '' })
})

test('an old reading and an ended window are quiet and say so; a share past the whole is 100', () => {
  const limit = (usage: object) => {
    const item = limitItems(deckWith({ usage: { ...USAGE, ...usage } }), gridOf(62), NOW).fiveHours
    if (!item) throw new Error('no 5-hour limit')
    const { pct, isQuiet = false, mark, detail } = faceOf(item, 'gauge')
    return { pct, isQuiet, mark, detail: plain(detail) }
  }
  expect(limit({ limitsAt: NOW - MIN })).toEqual({ pct: 31, isQuiet: false, mark: 70, detail: '→ 13:30' })
  expect(limit({ limitsAt: NOW - 50 * MIN })).toEqual({ pct: 31, isQuiet: true, mark: 70, detail: 'as of 11:10' })
  expect(limit({ limits: [{ kind: 'five_hour', pct: 95, resetsAt: NOW - MIN }] })).toEqual({ pct: 0, isQuiet: true, mark: null, detail: 'reset' })
  const over = contextItem(deckWith({ usage: { ...USAGE, tokens: 440_000 } }), gridOf(62))
  if (!over) throw new Error('no context')
  const { pct, ink, detail } = said(faceOf(over, 'gauge'))
  expect([pct, ink, detail]).toEqual([100, COLORS.bad, '440k / 400k'])
  const [five, week] = both(codexRows(CODEX as never, NOW, gridOf(62))).map(item => said(faceOf(item, 'gauge')))
  expect(five).toEqual({ kind: 'gauge', icon: 'hours', name: '5 hours', pct: 22, own: COLORS.codex, ink: COLORS.codex, mark: 80, detail: '→ 13:00', whole: '→ 13:00, in 60 min' })
  expect([week?.name, week?.icon, week?.pct, week?.isQuiet, week?.detail]).toEqual(['7 days', 'days', 26, true, 'as of 11:30'])
})

test("a gauge's ink is the colour of its row at 50, 80 and 95 percent, with and without a pace; what will not last has the sign ! too", () => {
  const { claude, codex, computer, warn, bad } = COLORS
  /** The reset that puts the mark of a 5-hour window at `mark` percent. */
  const resetAt = (mark: number) => NOW + 5 * HOUR * (1 - mark / 100)
  const claudeItem = (kind: string) => (pct: number, mark: number | null) => {
    const items = limitItems(deckWith({ usage: { limits: [{ kind, pct, resetsAt: mark === null ? null : resetAt(mark) }] } }), gridOf(62), NOW)
    return kind === 'spend' ? items.spend : items.fiveHours
  }
  const codexItem = (pct: number, mark: number | null) =>
    codexRows({ ...CODEX, limits: [{ pct, resetsAt: mark === null ? null : resetAt(mark), minutes: 300 }] } as never, NOW, gridOf(62)).left[0]
  const loadItem = (key: string) => (pct: number) =>
    both(machineRows({ ...SNAP, trend: undefined, cpu: pct, gpu: { ...SNAP.gpu, pct }, ram: [pct, 100] }, gridOf(62))).find(item => item.key === key)
  const contextAt = (pct: number) => contextItem(deckWith({ usage: { ...USAGE, tokens: pct * 4000 } }), gridOf(62))
  type Build = (pct: number, mark: number | null) => Item | null | undefined
  const cases: [string, Build, string, string, number | null, [string, string, string]][] = [
    ['5 hours, no pace', claudeItem('five_hour'), claude, ICON.hours, null, [claude, warn, bad]],
    ['5 hours, slower than time', claudeItem('five_hour'), claude, ICON.hours, 96, [claude, warn, bad]],
    ['5 hours, faster than time', claudeItem('five_hour'), claude, ICON.hours, 20, [claude, warn, bad]],
    ['spend', claudeItem('spend'), claude, ICON.cost, null, [claude, warn, bad]],
    ['Codex, no pace', codexItem, codex, ICON.hours, null, [codex, warn, bad]],
    ['Codex, slower than time', codexItem, codex, ICON.hours, 96, [codex, warn, bad]],
    ['context', contextAt, claude, '◑', null, [claude, warn, bad]],
    ['RAM', loadItem('RAM'), computer, ICON.ram, null, [computer, warn, bad]],
    ['CPU', loadItem('CPU'), computer, ICON.cpu, null, [computer, warn, bad]],
    ['GPU', loadItem('GPU'), computer, ICON.gpu, null, [computer, warn, bad]],
  ]
  for (const [name, build, own, icon, mark, inks] of cases) {
    for (const [index, pct] of [50, 80, 95].entries()) {
      const item = build(pct, mark)
      if (!item) throw new Error(`no row for ${name}`)
      const face = faceOf(item, 'gauge')
      const bar = item.row.find(isLive)
      expect([name, pct, face.pct, face.own, face.ink]).toEqual([name, pct, pct, own, inks[index]])
      expect([name, pct, face.mark === null ? null : Math.round(face.mark)]).toEqual([name, pct, mark])
      const isAhead = mark !== null && pct > mark
      const lasts = mark !== null && !isAhead && pct < 90
      expect([name, pct, colourOf(item.row), bar?.still.some(cell => cell.color === face.ink)]).toEqual([name, pct, isAhead && face.ink === own ? warn : face.ink, true])
      expect([name, pct, plain(item.row).slice(0, 2)]).toEqual([name, pct, `${isAhead || (face.ink !== own && !lasts) ? '!' : icon} `])
    }
  }
})

test('facts are whole where their rows are cut', () => {
  const grid = gridOf(24)
  const rowsOf = (place: object, isShort = false) => both(sessionRows(deckWith(), { ...SNAP, place: { ...PLACE, ...place } }, NOW, grid, isShort))
  const fact = (item: Item) => {
    const { icon, name, value } = faceOf(item, 'fact')
    return [icon, name, plain(value)]
  }
  const items = rowsOf({})
  expect(shownIn(named(items, 'branch'), 24)).toBe('↱ Branch   feature/a-v…')
  expect(fact(named(items, 'branch'))).toEqual(['branch', 'Branch', LONG_BRANCH])
  expect(shownIn(named(items, 'git'), 24)).toContain('~24')
  expect(fact(named(items, 'git'))).toEqual(['git', 'Git', '24 changed · 3 new · 2 to push · 1 to pull'])
  expect(fact(named(items, 'cost'))).toEqual(['cost', 'Cost', '$12.30'])
  expect(fact(named(rowsOf({ changed: 0, new: 0, ahead: 0, behind: 0 }), 'git'))).toEqual(['git', 'Git', 'all pushed'])
  const folder = 'a-folder-with-a-long-name'
  const project = named(rowsOf({ branch: '', folder }), 'project')
  expect([shownIn(project, 24).endsWith('…'), fact(project)]).toEqual([true, ['project', 'Project', folder]])
  expect(fact(named(rowsOf({}, true), 'branch'))).toEqual(['branch', 'Branch', `${LONG_BRANCH}*`])
})

test('the advisor says what it does or its last advice, under the whole of its label', () => {
  const of = (architect: object, label?: string) =>
    advisorItem(deckOf({ architect }), label).map(item => {
      const { icon, name, value } = faceOf(item, 'fact')
      return [icon, name, plain(value), plain(item.row)]
    })
  expect(of({ consults: [], lastAdvice: 'x' })).toEqual([])
  expect(of(consult(NOW))).toEqual([['advisor', 'Advisor', 'Try the smaller step', '✦ Advisor  Try the smaller step']])
  expect(of(consult(null), 'LIGHTHOUSE ARCHITECT')).toEqual([['advisor', 'Lighthouse architect', 'thinking', '✦ Lighthouse …thinking']])
})

test('a job says its name whole, its state and its numbers', () => {
  const name = 'A description of a task that no narrow pane can hold'
  const deck = deckWith({
    agents: [card('a', { description: name }), card('b', { status: 'done', endedAt: NOW - MIN, ctx: 0 }), card('c', { status: 'error', endedAt: NOW })],
  })
  const jobs = jobsOf(deck)
  const table = tableOf(jobs, NOW, 30)
  const items = jobs.map(job => jobItem(job, table, NOW))
  expect(plain(items[0]?.row ?? [])).toContain('…')
  const at = NOW - 3 * MIN
  expect(items.map(item => item.face) as unknown[]).toEqual([
    { kind: 'job', id: 'a', name, state: 'running', depth: 0, startedAt: at, endedAt: null, contextTokens: 84_000, contextPct: null },
    { kind: 'job', id: 'b', name: 'Task b', state: 'done', depth: 0, startedAt: at, endedAt: NOW - MIN, contextTokens: 0, contextPct: null },
    { kind: 'job', id: 'c', name: 'Task c', state: 'failed', depth: 0, startedAt: at, endedAt: NOW, contextTokens: 84_000, contextPct: null },
    { kind: 'job', id: 'c1', name: 'Run c1', state: 'running', depth: 0, startedAt: NOW - 2 * MIN, endedAt: null, contextTokens: 74_000, contextPct: null },
    { kind: 'job', id: 'c2', name: 'Run c2', state: 'stopped', depth: 1, startedAt: NOW - 2 * MIN, endedAt: NOW - MIN, contextTokens: 74_000, contextPct: null },
  ])
})

test('a log line says who, what and of which kind, whole, and how often', () => {
  const { text: ink, claude, label } = COLORS
  const face = (at: number, who: string, whoInk: string, text: string, state: string, times = 1, isRepeat = false) =>
    ({ kind: 'log', at, who, whoInk, text, state, times, isRepeat })
  expect(logItems(deckWith().log, 30).map(item => item.face) as unknown[]).toEqual([
    face(NOW - 2 * MIN, 'you', ink, 'go on', 'you'),
    face(NOW - MIN, 'main', claude, 'Read → src/lamp.py', 'step'),
    face(NOW - MIN, 'main', claude, 'Bash failed', 'error', 1, true),
    face(NOW, 'Keeper A', label, 'finished', 'done'),
    face(NOW, 'main', claude, 'advisor: before a plan', 'consult', 2),
  ])
  const text = 'a text that is longer\nthan the row of a narrow pane can ever hold'
  const item = logItem({ at: NOW, who: 'A writer with a long name', text, agentId: null, kind: 'info' }, 40)
  const long = faceOf(item, 'log')
  expect([shownIn(item, 40).endsWith('…'), long.text, long.who]).toEqual([true, text.replace('\n', ' '), 'A writer with a long name'])
})

test('an alert says its long head and its whole tail where the row says the short ones', () => {
  const items = alertItems(deckWith(), { ...SNAP, commit: [79 * GB, 80 * GB], unity: UNITY }, [RUN], NOW, 40)
  expect(items.map(item => item.face) as unknown[]).toEqual([
    { kind: 'alert', head: 'Memory is running out', tail: '79 of 80 GB, Blender holds 7', isWarning: false },
    { kind: 'alert', head: 'Unity waits for an answer', tail: 'Scene(s) Have Been Modified', isWarning: false },
    { kind: 'alert', head: '2 A very long name of tests tests failed', tail: 'Prices_never_negative', isWarning: false },
    { kind: 'alert', head: 'Disk D has 40 GB left', tail: '', isWarning: false },
  ])
  expect(items.filter(item => shownIn(item, 40).endsWith('…')).length).toBeGreaterThan(0)
})

test('the checks say their totals, the newest checks by colour, and in words what needs a look first', () => {
  const item = checkItem(deckWith(), 62, gridOf(62))
  if (!item) throw new Error('no checks')
  const face = faceOf(item, 'checks')
  const { good, text, bad, warn, quiet } = COLORS
  expect({ ...face, words: texts(face.words) }).toEqual({
    kind: 'checks',
    name: 'Allowed',
    totals: { rule: 210, ask: 1, cleared: 2, deny: 2 },
    recent: [{ ink: good, verdict: 'rule' }, { ink: text, verdict: 'cleared' }, { ink: bad, verdict: 'deny' }],
    words: ['1 asks you', '2 denied', '212 allowed'],
  })
  expect(face.words.map(colourOf)).toEqual([warn, bad, quiet])
})

test('a run of tests says every count with its word, what is 0 only for the passed', () => {
  const item = testItem(RUN, NOW, 30)
  const { counts, ...rest } = faceOf(item, 'test')
  expect(rest).toEqual({ kind: 'test', name: 'A very long name of tests', passed: 4377, failed: 2, skipped: 3, seconds: 169.6, at: NOW - HOUR })
  expect([texts(counts), counts.map(colourOf)]).toEqual([['4377 passed', '2 failed', '3 skipped'], [COLORS.good, COLORS.bad, COLORS.label]])
  expect(plain(item.row)).not.toContain('passed')
  expect(texts(faceOf(testItem({ ...RUN, passed: 0, failed: 0, skipped: 0 }, NOW, 62), 'test').counts)).toEqual(['0 passed'])
})

test('the computer says its loads without a chart among their words, and its disks', () => {
  const items = both(machineRows(SNAP, gridOf(62)))
  const { computer, warn, bad, text } = COLORS
  const load = (icon: string, name: string, pct: number, ink: string, detail: string) => ({ kind: 'gauge', icon, name, pct, own: computer, ink, mark: null, detail })
  expect(['RAM', 'CPU', 'GPU', 'VRAM'].map(key => said(faceOf(named(items, key), 'gauge'))) as unknown[]).toEqual([
    load('ram', 'RAM', 56, computer, '18 / 32 GB'),
    load('cpu', 'CPU', 40, computer, ''),
    load('gpu', 'GPU', 91, bad, '81° · 120 W'),
    load('vram', 'VRAM', 88, warn, '7 / 8 GB'),
  ])
  expect(faceOf(named(items, 'disks'), 'disks')).toEqual({
    kind: 'disks',
    name: 'Free',
    disks: [{ letter: 'C', free: '221 GB', ink: text }, { letter: 'D', free: '40 GB', ink: bad }],
  })
})

test('the charts give their whole history, the peak in it and the heat of the card', () => {
  const [cpu, gpu] = chartFaces(SNAP)
  if (!cpu || !gpu) throw new Error('a chart is missing')
  const { computer, bad, warn, quiet } = COLORS
  expect(cpu.face).toEqual({
    kind: 'chart', icon: 'cpu', name: 'CPU', now: 40, ink: computer, peak: 97, values: [10, 97.4, 20, 30, 40.4], span: '1 min', notes: [],
  })
  expect({ ...gpu.face, notes: texts(gpu.face.notes) }).toEqual({
    kind: 'chart', icon: 'gpu', name: 'GPU', now: 91, ink: bad, peak: 91, values: [5, 6, 7, 8, 91], span: '1 min', notes: ['81°', '120 W'],
  })
  expect(gpu.face.notes.map(colourOf)).toEqual([warn, quiet])
  const [busy] = cpu.more?.() ?? []
  expect(busy && typeof busy !== 'string' ? plain(busy) : busy).toContain('about 13 of 32 threads')
  expect([chartFaces({ ...SNAP, cpu: null }).map(({ face }) => face.name), chartFaces({ ...SNAP, trend: undefined })]).toEqual([['GPU'], []])
})

test('the state of the main thread: a word, its colour, since when, and what weighs most first', () => {
  const { good, warn, quiet, bad, text } = COLORS
  const of = (over: Record<string, unknown>) => {
    const { notes, ...rest } = statusOf(deckWith(over), NOW)
    return { ...rest, notes: texts(notes), inks: notes.map(colourOf) }
  }
  expect(of({})).toEqual({ state: 'working', word: 'working', ink: good, since: NOW - 4 * MIN, notes: ['2 failed calls', '6 edits'], inks: [bad, quiet] })
  expect(of({ turn: { startedAt: 0, edits: 0, errors: 0 } })).toEqual({ state: 'working', word: 'working', ink: good, since: null, notes: [], inks: [] })
  const { notes, ...waits } = of({ main: { ...DECK.main, waiting: { on: 'permission prompt', since: NOW - MIN } } })
  expect(waits).toEqual({ state: 'waiting', word: 'waits for you', ink: warn, since: NOW - MIN, inks: [text] })
  expect(notes).toEqual(['permission'])
  const receipt = { durationMs: 61_000, agents: 1, edits: 3, errors: 1, costDelta: 0.4 }
  expect(of({ main: { ...DECK.main, isRunning: false }, receipt })).toEqual({
    state: 'idle',
    word: 'idle',
    ink: quiet,
    since: null,
    notes: ['1 failed call', '1 agent running', '3 edits', 'last turn 1:01', '+$0.40'],
    inks: [bad, text, quiet, quiet, quiet],
  })
})

test('a run says how full its context is only where its tool says how much it holds', () => {
  const [known, unknown, over] = jobsOfRuns([runOf('a', { window: 475_000 }), runOf('b'), runOf('c', { window: 70_000 })] as never)
  expect([known?.contextPct, unknown?.contextPct, over?.contextPct]).toEqual([16, null, 100])
  const table = tableOf([known!, unknown!], NOW, 100)
  expect(plain(jobItem(known!, table, NOW).row)).toMatch(/2:00 ◔  74k$/)
  expect(plain(jobItem(unknown!, table, NOW).row)).toMatch(/2:00    74k$/)
})

test('the headings of Codex and Unity are pieces, whole', () => {
  expect(texts(codexHead(CODEX as never, 2).notes)).toEqual(['2 running', 'gpt-6.1-sol', 'high'])
  expect(texts(codexHead(CODEX as never, 0).notes)).toEqual(['idle', 'gpt-6.1-sol', 'high'])
  const unityNotes = (over: object) => unityHead({ ...UNITY, ...over } as never).notes
  const busy = unityNotes({ state: 'busy', detail: 'has not answered for 40 seconds' })
  expect([texts(busy), busy.map(colourOf)]).toEqual([['busy has not answered for 40 seconds', 'no errors', 'Game*'], [COLORS.good, COLORS.quiet, COLORS.quiet]])
  expect(texts(unityNotes({ errors: 2 }))).toEqual(['waits for an answer', 'Game*'])
  expect(texts(unityNotes({ state: 'closed' }))).toEqual(['closed'])
})

test('a face takes the colours of the palette in force', () => {
  const inkNow = () => {
    const item = contextItem(deckWith(), gridOf(62))
    return item && faceOf(item, 'gauge').ink
  }
  setLook({ palette: 'light' })
  const light = inkNow()
  setLook({ palette: 'dark' })
  expect([light, inkNow()]).toEqual([PALETTES.light.claude, PALETTES.dark.claude])
})

// ---------------------------------------------------------------- the terminal's own drawing

test('no forecast, in any language, is wider than its column', () => {
  const widest = LANGUAGES.map(language => {
    setLanguage(language)
    const { minutes, hours, days, lastsFor } = tr().limits
    return Math.max(...[minutes(59), hours(47), days(6)].map(span => widthOf(lastsFor(span))))
  })
  setLanguage('en')
  expect([widest.length, widest.every(width => width <= DETAILS_WIDTH)]).toEqual([3, true])
})

test('no reset time, of any weekday, in any language, is wider than its column', () => {
  let measured = 0
  for (const language of LANGUAGES) {
    setLanguage(language)
    for (let day = 0; day < 7; day += 1) {
      const row = resets(new Date(2026, 11, 20 + day, 16, 40).getTime(), NOW)
      measured += 1
      expect([language, day, plain(row).endsWith('16:40'), lengthOf(row) <= DETAILS_WIDTH]).toEqual([language, day, true, true])
    }
  }
  setLanguage('zh-Hans')
  const limits = [{ kind: 'seven_day', pct: 40, resetsAt: new Date(2026, 11, 20, 16, 40).getTime() }]
  const item = limitItems(deckWith({ usage: { ...USAGE, limits } }), gridOf(40), NOW).sevenDays
  const row = item ? shownIn(item, 40) : ''
  setLanguage('en')
  expect([measured, row.slice(-9)]).toEqual([21, '→ 周日16:40'])
})

type Cell = { fill: number; color: string }
const cellsIn = (row: Row | undefined) => (row ?? []).filter(isLive).flatMap(piece => piece.props.cells as Cell[])

test('a past peak has the blue of the rest of its chart; only the newest cell is red, and only while the load is high', () => {
  const past = [...Array.from({ length: 20 }, () => 10), 99, 98, ...Array.from({ length: 18 }, () => 12)]
  const high = [...Array.from({ length: 39 }, () => 10), 95]
  const drawings: [string, (values: number[]) => Row[]][] = [
    ['row', values => [chart(values, values.length, 11)]],
    ['tall', values => tallChart('i', 'CPU', [], values, values.length, 51, 4)],
    ['picture', values => pictureChart('i', 'CPU', [], values, values.length, 42, 4)],
  ]
  // The row brightens towards now and a tall chart towards its top: all of it shades of one blue.
  const calm = new Set(Array.from({ length: 2001 }, (_, part) => mix(COLORS.card, COLORS.computer, part / 2000)))
  for (const [name, draw] of drawings) {
    const rowsOf = (values: number[]) => draw(values).map(cellsIn).filter(cells => cells.length > 0)
    const colours = rowsOf(past).flat().filter(cell => cell.fill > 0 && cell.color !== COLORS.track).map(cell => cell.color)
    expect([name, colours.length > 5, colours.filter(color => !calm.has(color))]).toEqual([name, true, []])
    const hot = rowsOf(high)
    expect([name, hot.length > 0]).toEqual([name, true])
    for (const cells of hot) {
      const red = cells.flatMap((cell, index) => (cell.color === COLORS.bad ? [index] : []))
      expect([name, red]).toEqual([name, [cells.length - 1]])
    }
  }
})

test('the tall charts of CPU and GPU share one scale, 0 to 100; their warning has a sign beside its colour', () => {
  const highOf = (draw: typeof tallChart, value: number) =>
    draw('i', 'CPU', [], Array.from({ length: 40 }, () => value), 40, 51, 4).reduce((sum, row) => sum + (cellsIn(row).at(-1)?.fill ?? 0), 0)
  expect([25, 50, 100].map(value => highOf(tallChart, value))).toEqual([1, 2, 4])
  expect([25, 50, 100].map(value => highOf(pictureChart, value))).toEqual([0.25, 0.5, 1])
  const signOf = (draw: typeof tallChart, value: number) => plain(draw('i', 'CPU', [], [value], 1, 51, 4)[0] ?? []).slice(0, 6)
  expect([40, 80, 95].map(value => [signOf(tallChart, value), signOf(pictureChart, value)])).toEqual([['i CPU ', 'i CPU '], ['! CPU ', '! CPU '], ['! CPU ', '! CPU ']])
})

const lum = (hex: string) => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5]
    .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}
const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)

test('quiet words read on dark grounds and cards, the light warning on white and cards, and it is lighter than the light red', () => {
  const { dark, light } = PALETTES
  for (const ground of ['#191919', '#000000', dark.card]) expect([ground, contrast(dark.quiet, ground) >= 4.9]).toEqual([ground, true])
  for (const ground of ['#ffffff', light.card]) expect([ground, contrast(light.warn, ground) >= 4.5]).toEqual([ground, true])
  expect(lum(light.warn)).toBeGreaterThan(lum(light.bad))
  expect(contrast(light.warn, light.bad)).toBeGreaterThan(1.25)
})
