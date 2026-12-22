import { expect, test } from 'claude-code/testing'

import { deckOf } from '../hooks/deck'
import Clock from '../hooks/clock'
import Gauge from '../hooks/gauge'
import Lane from '../hooks/lane'
import Sign from '../hooks/sign'
import Surge from '../hooks/surge'
import Wave from '../hooks/wave'
import type { Item, Row } from '../hooks/row'

import { agentsShown, codexRows, jobItem, jobOfCard, jobsOfRuns, runsInUse, tableOf, unityState, withLastChildren, workOf } from '../hooks/agents'
import { alertItems } from '../hooks/alerts'
import { en } from '../hooks/text/en'
import { uk } from '../hooks/text/uk'
import { zhHans } from '../hooks/text/zh-Hans'
import { cellsOf } from '../hooks/bars'
import { activity, chartRows, logTrend, tallChart, trendOf } from '../hooks/charts'
import { gridOf, planOf } from '../hooks/grid'
import { matrixOf } from '../hooks/ledger'
import { lastLogRows, logItem, logItems } from '../hooks/log'
import { agoWord, lastsFor, limitNow, recentFact, recentRate } from '../hooks/limits'
import { lightAt, lineOf, placeOf, roundOf, waveOf } from '../hooks/live'
import { COLORS, GLYPH, ICON, iconsFor, PALETTES, setLook, SIGN_SETS } from '../hooks/look'
import { machineItem, machineRows, parseSnap } from '../hooks/machine'
import { checkItem, dotnetRun, testItem } from '../hooks/results'
import { cut, fitRow, fittingPaths, hhmm, isLive, lengthOf, mix, padLeft, padTo, RED_FROM, seg as piece, shortenRow, widthOf, wrap } from '../hooks/row'
import { contextItem, contextOf, gitItem, minutesLeft, sessionRows, working } from '../hooks/session'
import { BOXED_BUTTONS } from '../hooks/cards/boxed'
import { paint } from '../hooks/pane'
import { gridParts } from '../hooks/webview'

const GB = 1024 ** 3
const NOW = 1_797_000_000_000
const MIN = 60_000
const agent = (id: string, description: string, over = {}) => ({
  id,
  type: 'general-purpose',
  model: 'claude-opus-5-5',
  description,
  status: 'running',
  spawnedAt: NOW - 3 * MIN,
  endedAt: null,
  ctx: 84_000,
  out: 1,
  steps: 12,
  lastStop: null,
  tools: [{ tool: 'Read', text: 'Read → src/lamp.py', isError: false }],
  answer: '',
  ...over,
})
const DECK: Record<string, unknown> = {
  main: { model: 'claude-opus-5-5', effort: 'high', steps: 214, isRunning: true },
  usage: {
    tokens: 298_000,
    window: 1_000_000,
    compactWindow: 400_000,
    costUsd: 12.3,
    compactions: 2,
    limits: [
      { kind: 'five_hour', pct: 31, resetsAt: NOW + 90 * MIN },
      { kind: 'seven_day', pct: 61, resetsAt: NOW + 3 * 1440 * MIN },
    ],
  },
  gate: {
    recent: [
      { verdict: 'rule', detail: 'Read → a' },
      { verdict: 'rule', detail: 'Read → b' },
      { verdict: 'deny', detail: 'Bash → rm -rf /' },
    ],
    totals: { file: { rule: 10, ask: 0, cleared: 2, deny: 0 }, shell: { rule: 200, ask: 0, cleared: 0, deny: 1 } },
  },
  agents: [agent('a', 'Keeper A: last six lamp scenes'), agent('b', 'Read the docs', { status: 'done', endedAt: NOW - MIN })],
  loops: [],
  turn: { startedAt: NOW - 4 * MIN, edits: 6, errors: 2 },
  receipt: null,
  architect: { consults: [], lastAdvice: '' },
  log: [{ at: NOW, who: 'Keeper A', text: 'spawned · general-purpose', agentId: 'a', kind: 'info' }],
}
const AT_REST = { ...DECK, main: { ...(DECK.main as object), isRunning: false } }
const EDIT_MODE = { name: 'EditMode', passed: 4377, failed: 0, skipped: 3, seconds: 169.6, at: NOW - 60 * MIN, names: [] as string[] }
const UNITY = {
  state: 'ready',
  detail: '',
  scene: 'Game',
  isDirty: true,
  version: '6000.6.0f1',
  errors: 0,
  firstError: '',
  test: EDIT_MODE,
}
const run = (id: string, title: string, over = {}) => ({
  id,
  parent: null,
  title,
  status: 'running',
  startedAt: NOW - 2 * MIN,
  endedAt: null,
  ctx: 74_000,
  model: 'gpt-6.1-sol',
  effort: 'high',
  cwd: 'C:\\code\\lighthouse',
  answer: 'The beam reads well',
  window: 475_000,
  sent: 400_000,
  cached: 344_000,
  out: 5_600,
  tools: [{ tool: 'Shell', text: 'Shell → npm test', isError: true }],
  ...over,
})
const geminiRun = (id: string, title: string, over = {}) => run(id, title, { model: 'gemini-helium-high', effort: '', window: 0, ...over })
const GEMINI = {
  plan: '',
  limits: [] as object[],
  runs: [
    geminiRun('g1', 'Check the lamp colours'),
    geminiRun('g2', 'research: which lamps are red', { parent: 'g1', status: 'done', startedAt: NOW - 90_000, endedAt: NOW - MIN }),
  ],
}
const CODEX = {
  model: 'gpt-6.1-sol',
  effort: 'high',
  plan: 'plus',
  limits: [
    { pct: 22, resetsAt: NOW + 60 * MIN, minutes: 300 },
    { pct: 26, resetsAt: NOW + 4 * 1440 * MIN, minutes: 10_080 },
  ],
  runs: [run('c2', 'Euler: tide table check', { parent: 'c1', status: 'done', endedAt: NOW - MIN }), run('c1', 'harbour-review-1')],
}
const reading = (commit: number, over = {}) => ({
  ram: [18 * GB, 32 * GB],
  commit: [commit * GB, 80 * GB],
  cpu: 5,
  threads: 32,
  gpu: { pct: 8, temp: 50, watts: 8, vram: [2.1 * GB, 8 * GB] },
  disks: [{ letter: 'C', free: 221 * GB, total: 700 * GB }],
  top: [{ name: 'Blender', count: 3, bytes: 7 * GB }],
  place: {
    root: 'C:\\code\\lighthouse',
    folder: 'lighthouse',
    branch: 'feature/harbour-lights',
    lastCommit: 'Lamp room',
    changed: 24,
    new: 0,
    files: ['src/lamp.py'],
    ahead: 2,
    behind: 0,
    upstream: 'origin/feature',
    toPush: ['Fix tide table'],
  },
  unity: UNITY,
  codex: CODEX,
  gemini: null,
  error: null,
  ...over,
})
const pane = (bodyColumns = 62, placement: 'dock' | 'inline' = 'dock', requestId = 'wavedeck') =>
  ({
    plugin: 'wavedeck',
    component: 'Pane',
    requestId,
    surface: 'terminal',
    props: { title: 'Wavedeck', isFocused: false, bodyColumns, placement, scroll: { offset: 0, bodyRows: 50 }, view: {} },
  }) as any

const seat = (on: any, deck: Record<string, unknown>, snap: unknown, dotnet: unknown = null) => {
  const mine: Record<string, unknown> = {
    snap: { shape: 'snap-5', value: snap },
    open: { shape: 'open-2', value: { row: null } },
    dotnet: { shape: 'dotnet-1', value: dotnet },
  }
  on('clock.now', () => ({ value: NOW }))
  on('state.get', (_: any, e: any) => ({ value: { value: e.key in mine ? mine[e.key] : deck[e.key], version: 1 } }))
  on('state.set', (_: any, e: any) => {
    mine[e.key] = e.value
    return { value: { isSet: true, version: 2 } }
  })
  on('ui.render', ($: any, e: any) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  return mine
}
/** Words under running lights are cut where the colour changes: each is read whole from its part's props. */
const lit = async (ui: any) =>
  (await ui.findAll({ type: 'Client' }))
    .map((c: any) => c.props?.props?.lead ?? c.props?.lead)
    .filter((x: unknown) => typeof x === 'string')
const times = async (ui: any, text: RegExp) =>
  (await ui.findAll({ type: 'Text', text })).length + (await lit(ui)).filter((x: string) => text.test(x)).length
const has = async (ui: any, text: RegExp) => (await times(ui, text)) > 0
/** Details come out of moving parts, one for each row. */
const unfolds = async (ui: any, row: string, text: RegExp) => {
  if (await has(ui, text)) return true
  for (let i = 0; i < 16; i += 1) {
    try {
      if ((await ui.find({ type: 'Text', text, in: `more-${row}-${i}` })) !== undefined) return true
    } catch {
      return false
    }
  }
  return false
}
const expectAll = async (ui: any, texts: RegExp[], isThere = true) => {
  for (const text of texts) expect([String(text), await has(ui, text)]).toEqual([String(text), isThere])
}

test('one look holds the session, the agents, Codex, Unity, the tests and the computer', async ($, on) => {
  seat(on, DECK, reading(25), { ...EDIT_MODE, name: 'dotnet', passed: 3099, skipped: 0 })
  for (const columns of [62, 83, 110, 40]) {
    const ui = await $.ui.mount(pane(columns))
    await expectAll(ui, [
      /^Wavedeck $/,
      /Context/,
      /75%/,
      /298k/,
      /working/,
      /^feature\/harbour-lights$/,
      /Allowed/,
      /^(Claude agents|Agents|Work) $/,
      /Codex/,
      /harbour-review/,
      /└ Euler/,
      /^Unity $/,
      / ready/,
      /no errors/,
      /EditMode/,
      /^4377$/,
      /dotnet/,
      /^3099$/,
      /^Computer $/,
      /^Log $/,
    ])
    // What Claude Code shows itself, and what only explains a row, is in the details.
    await expectAll(ui, [/running out/, /[а-яіїєґ]/i, /Opus 5\.5/, /^lighthouse *$/, /^ +212$/, /Commit/, /Blender/, /Access/], false)
    await ui.unmount()
  }
})

test('what needs the person stands on top and says what to do on a press', async ($, on) => {
  const failed = { ...EDIT_MODE, failed: 1, names: ['Prices_never_negative'] }
  seat(
    on,
    DECK,
    reading(74, {
      unity: {
        ...UNITY,
        state: 'dialog',
        detail: 'Scene(s) Have Been Modified',
        errors: 2,
        firstError: 'A.cs:12 CS0103 no such name',
        test: failed,
      },
    }),
  )
  let ui = await $.ui.mount(pane(110))
  await expectAll(ui, [
    /^\S+ Memory is running out +$/,
    /74 of 80 GB, Blender holds 7/,
    /^\S+ Unity waits for an answer +$/,
    /^\S+ 2 script errors +$/,
    /no such name · A\.cs:12/,
    /^\S+ 1 EditMode test failed +$/,
    /Prices_never_negative/,
  ])
  await ui.press({ key: 'alert-memory' })
  await ui.unmount()
  ui = await $.ui.mount(pane(110))
  expect(await unfolds(ui, 'alert-memory', /3 processes/)).toBe(true)
  await ui.unmount()
})

const UNFOLDED: [string, RegExp][] = [
  ['context', /2 times/],
  ['claude-5 hours', /At this pace/],
  ['branch', /C:\\code/],
  ['branch', /Lamp room/],
  ['git', /Fix tide table/],
  ['checks', /rm -rf/],
  ['cost', /Opus 5\.5/],
  ['job-a', /src\/lamp\.py/],
  ['job-c1', /The beam reads well/],
  ['codex-300', /Resets/],
  ['RAM', /3 processes/],
  ['RAM', /Commit/],
  ['RAM', /221 of 700 GB free/],
]
// A test for each: together they mount the pane 52 times, more than a slow machine does in a test's five seconds.
for (const [key, text] of UNFOLDED) {
  test(`a press on ${key} unfolds its details with ${text.source}, the next one folds them`, async ($, on) => {
    seat(on, DECK, reading(25))
    for (const isThere of [true, false]) {
      let ui = await $.ui.mount(pane(83))
      await ui.press({ key })
      await ui.unmount()
      ui = await $.ui.mount(pane(83))
      expect([key, isThere, await unfolds(ui, key, text)]).toEqual([key, isThere, isThere])
      await ui.unmount()
    }
  })
}

test('every width from very narrow to very wide is drawn', async ($, on) => {
  seat(on, DECK, reading(25))
  for (const columns of [24, 28, 33, 40, 43, 44, 50, 59, 60, 77, 90, 124, 125, 150, 180, 300]) {
    const ui = await $.ui.mount(pane(columns))
    expect([columns, await has(ui, /engine/), await has(ui, /^Wavedeck $/)]).toEqual([columns, false, true])
    await ui.unmount()
  }
})

test('a long branch is shortened; without git, Unity and Codex their rows are gone', async ($, on) => {
  seat(
    on,
    DECK,
    reading(25, {
      place: {
        root: 'C:\\x',
        folder: 'x',
        branch: 'feature/a-very-long-branch-name-that-cannot-fit',
        lastCommit: '',
        changed: 1,
        new: 0,
        files: ['a'],
        ahead: null,
        behind: 0,
        upstream: '',
        toPush: [],
      },
      unity: null,
      codex: null,
    }),
  )
  const ui = await $.ui.mount(pane(40))
  await expectAll(ui, [/^feature\/.*…$/, /^ changed$/])
  await expectAll(ui, [/^Unity $/, /^Codex $/, /^Tests $/], false)
  await ui.unmount()
})

test('it draws before the collector has stored anything and before the first reading', async ($, on) => {
  seat(on, {}, null)
  const ui = await $.ui.mount(pane())
  await expectAll(ui, [/Reading the computer/])
  await expectAll(ui, [/^engine$/], false)
  await ui.unmount()
})

test('inline is short and other panes are left alone', async ($, on) => {
  seat(on, DECK, reading(25))
  const inline = await $.ui.mount(pane(100, 'inline'))
  await expectAll(inline, [/Context/])
  await expectAll(inline, [/Blender/], false)
  await inline.unmount()
  const other = await $.ui.mount(pane(62, 'dock', 'other'))
  await expectAll(other, [/Context/], false)
  await other.unmount()
})

/** The sections of a full pane as they are, by their rank. */
const REAL_SIZES = [
  { full: 14, lean: 6, rank: 1, gap: 2 },
  { full: 6, lean: 3, rank: 2 },
  { full: 5, lean: 2, rank: 3 },
  { full: 5, lean: 1, rank: 4 },
  { full: 10, lean: 1, rank: 5 },
  { full: 6, lean: 0, rank: 6 },
]

test('a short pane keeps blank rows as long as it can, then sections give way from the last, and what it draws always fits', () => {
  const sections = [
    { full: 6, lean: 3, rank: 1 },
    { full: 5, lean: 1, rank: 6 },
    { full: 3, lean: 0, rank: 7 },
  ]
  expect(planOf(sections, 30)).toEqual({
    isLean: [false, false, false],
    isHidden: [false, false, false],
    isHeadOnly: [false, false, false],
    hasAir: true,
    spare: 10,
  })
  expect(planOf(sections, 17).isLean).toEqual([false, false, true])
  expect(planOf(sections, 5).isHidden).toEqual([false, true, false])
  const cost = (room: number) => {
    const plan = planOf(REAL_SIZES, room)
    const rows = REAL_SIZES.map((x, i) => (plan.isHidden[i] ? 0 : plan.isLean[i] ? x.lean : x.full))
    const shown = rows.filter(n => n > 0).length
    const gaps = REAL_SIZES.filter((x, i) => (x.gap ?? 0) > 0 && (rows[i] ?? 0) > (x.gap ?? 0)).length
    return { plan, used: 1 + rows.reduce((n, r) => n + (r > 0 ? r + 1 : 0), 0) + (plan.hasAir ? shown - 1 + gaps : 0), shown }
  }
  for (let room = 3; room <= 80; room += 1) {
    const { plan, used, shown } = cost(room)
    // Only the first rank is never hidden: nothing else can still be given up where it does not fit.
    expect([room, used <= room || (shown === 1 && !plan.isHidden[0]), plan.spare >= 0, plan.isHidden[0]]).toEqual([room, true, true, false])
  }
  expect([cost(80).plan.isLean.some(Boolean), cost(80).plan.hasAir, cost(10).plan.isHidden.filter(Boolean).length > 0]).toEqual([
    false,
    true,
    true,
  ])
})

test('details are wrapped between words', () => {
  expect(wrap('one two  three four', 9)).toEqual(['one two', 'three', 'four'])
  expect(wrap('a b c d e f g h i j', 1)).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', '…'])
})

test('a wide pane draws two panels, each section once', async ($, on) => {
  seat(on, AT_REST, reading(25))
  for (const [columns, corners] of [
    [124, 1],
    [125, 2],
    [240, 2],
  ] as const) {
    const ui = await $.ui.mount(pane(columns))
    expect([columns, (await ui.findAll({ type: 'Text', text: /^╭/ })).length]).toEqual([columns, corners])
    for (const title of [/^Wavedeck $/, /^(Claude agents|Agents|Work) $/, /^Unity $/, /^Computer $/, /^Log $/]) {
      expect([columns, String(title), await times(ui, title)]).toEqual([columns, String(title), 1])
    }
    await ui.unmount()
  }
})

test('a bar fills its cells at every level and shows any level above zero', () => {
  for (const width of [0, 1, 4, 9, 24]) {
    for (let pct = 0; pct <= 100; pct += 1) expect([width, pct, lengthOf(cellsOf(pct, width, '#93add6'))]).toEqual([width, pct, width])
  }
  const ink = COLORS.warn
  const names = new Map([[ink, '#'], [mix(COLORS.card, COLORS.track, 0.5), '.'], [mix(COLORS.card, ink, 0.4), '-'], [COLORS.text, '|']])
  /** `#` used, `+` half a cell of it, `-` free up to the mark, `|` the mark, `.` free. */
  const drawn = (pct: number, mark: number | null = null) =>
    cellsOf(pct, 10, ink, 0, mark).map(cell => (names.get(cell.color) ?? '+').repeat(cell.text.length)).join('')
  expect([drawn(0), drawn(1), drawn(40), drawn(45), drawn(100)]).toEqual(['..........', '#.........', '####......', '####+.....', '##########'])
  expect([drawn(40, 70), drawn(80, 30), drawn(100, 100)]).toEqual(['####---|..', '###|####..', '#########|'])
})

test('the narrowest heading still says who waits for whom, by its sign, its colour and the time', () => {
  const deck = (main: Record<string, unknown>) => deckOf({ ...DECK, main: { ...(DECK.main as object), ...main } } as never)
  const waits = working(deck({ waiting: { on: 'permission prompt', since: NOW - 40_000 } }), NOW, 7)
  const works = working(deck({ waiting: null }), NOW, 7)
  expect([plain(waits), waits.every(piece => isLive(piece) || piece.text.trim() === '' || piece.color === COLORS.warn)]).toEqual([`${ICON.pending} 0:40`, true])
  expect(plain(works).startsWith(`${ICON.running} `)).toBe(true)
  expect([lengthOf(waits) <= 7, lengthOf(works) <= 7]).toEqual([true, true])
})

test('what waits for you and what was denied stand whole in the row of permissions at every width', () => {
  for (const [ask, deny] of [[1, 1], [12, 3], [1, 0], [0, 25]] as const) {
    const gate = { ...(DECK.gate as object), totals: { shell: { rule: 40, cleared: 2, ask, deny } } }
    for (let width = 21; width <= 120; width += 1) {
      const said = plain(checkItem(deckOf({ ...DECK, gate } as never), width, gridOf(width))?.row ?? [])
      expect([width, ask, ask === 0 || new RegExp(`${ICON.pending} ${ask}(?!\\d)|(?<!\\d)${ask} asks you`).test(said)]).toEqual([width, ask, true])
      expect([width, deny, deny === 0 || new RegExp(`${ICON.failed} ${deny}(?!\\d)|(?<!\\d)${deny} denied`).test(said)]).toEqual([width, deny, true])
      expect([width, widthOf(said) <= width]).toEqual([width, true])
    }
  }
})

test('the grid keeps inside every width', () => {
  for (let width = 20; width <= 260; width += 1) {
    const grid = gridOf(width)
    const rowWidth = 11 + grid.barWidth + 5 + (grid.hasDetails ? 13 : 0)
    expect([width, rowWidth <= grid.half, grid.isTwo ? 2 * grid.half + 4 <= width : grid.half === width]).toEqual([width, true, true])
  }
})

test('a tall chart fills its box and shows calm loads too', () => {
  for (const [count, width] of [
    [1, 40],
    [30, 40],
    [240, 40],
    [240, 90],
  ] as const) {
    const rows = tallChart(
      'i',
      'CPU',
      [],
      Array.from({ length: count }, (_, i) => 5 + (i % 7)),
      count,
      width,
      4,
    )
    expect([count, width, rows.map(lengthOf)]).toEqual([count, width, [width, width, width, width]])
    const text = rows.map(plain).join('\n')
    expect([/peak \d+%/.test(text), /[▂▃▄▅▆▇█]/.test(text)]).toEqual([true, true])
  }
})

test('a chart is pressed as one and unfolds under its last row', async ($, on) => {
  const trend = { n: 60, cpu: Array.from({ length: 60 }, (_, i) => 10 + (i % 9)), gpu: Array.from({ length: 60 }, () => 5), context: [] }
  seat(on, DECK, reading(25, { trend }))
  for (const isThere of [true, false]) {
    let ui = await $.ui.mount(pane(130))
    await ui.press({ key: isThere ? 'chart-CPU-0' : 'chart-CPU-2' })
    await ui.unmount()
    ui = await $.ui.mount(pane(130))
    const found = await Promise.all([0, 1, 2, 3, 4, 5].map(i => unfolds(ui, `chart-CPU-${i}`, /On average/)))
    expect([isThere, found.filter(Boolean).length]).toEqual([isThere, isThere ? 1 : 0])
    await ui.unmount()
  }
})

test('a limit is yellow from 75% whatever its pace, and has the sign only where it will not last until its reset', () => {
  const { codex, warn, bad } = COLORS
  const look = (pct: number, passedPct: number) => {
    const limits = [{ pct, resetsAt: NOW + (1 - passedPct / 100) * 300 * MIN, minutes: 300, at: NOW }]
    const { row } = codexRows({ ...CODEX, limits } as never, NOW, gridOf(83)).left[0]!
    const bar = new Set(row.filter(isLive).flatMap(part => part.still).map(cell => cell.color))
    // The own colour brightens to its end, so of its shades only the last is looked for.
    return [[codex, warn, bad].filter(ink => bar.has(ink)), plain(row).startsWith(ICON.alert)]
  }
  expect([look(74, 95), look(75, 95), look(89, 95), look(90, 95)]).toEqual([[[codex], false], [[warn], false], [[warn], false], [[bad], true]])
  expect([look(60, 20), look(80, 20)]).toEqual([[[codex, warn], true], [[warn], true]])
})

test('each load is shown once: as a chart where rows are free, else as a row', async ($, on) => {
  const trend = { n: 60, cpu: Array.from({ length: 60 }, () => 10), gpu: Array.from({ length: 60 }, () => 5), context: [] }
  seat(on, DECK, reading(25, { trend }))
  for (const columns of [62, 83, 160]) {
    for (const bodyRows of [70, 26]) {
      const request = pane(columns)
      const ui = await $.ui.mount({ ...request, props: { ...request.props, scroll: { offset: 0, bodyRows } } })
      for (const name of [/CPU/, /GPU/])
        expect([columns, bodyRows, String(name), (await ui.findAll({ type: 'Button', text: name })).length]).toEqual([
          columns,
          bodyRows,
          String(name),
          1,
        ])
      await ui.unmount()
    }
  }
})

test('a low pane has a star by the branch in place of the row of git', async ($, on) => {
  seat(on, DECK, reading(25, { unity: null }))
  const request = pane(83)
  for (const [bodyRows, hasStar] of [
    [70, false],
    [12, true],
  ] as const) {
    const ui = await $.ui.mount({ ...request, props: { ...request.props, scroll: { offset: 0, bodyRows } } })
    expect([bodyRows, await has(ui, /^\*$/), await has(ui, /^ to push$/)]).toEqual([bodyRows, hasStar, !hasStar])
    await ui.unmount()
  }
})

test('the log is counted as it comes, though only its last 60 lines are kept', () => {
  const lines = (from: number, to: number, kind = 'info') =>
    Array.from({ length: to - from }, (_, i) => ({ at: NOW + (from + i) * 2000, who: '', text: '', kind, agentId: null })) as never
  const said = (trend: ReturnType<typeof logTrend>, at: number) =>
    plain(activity(trend, at))
  // Two a second-pair for ten minutes: 300 lines, of which 60 are there at any reading.
  let trend = logTrend(undefined, lines(0, 1), NOW)
  for (let seen = 1; seen <= 300; seen += 3) trend = logTrend(trend, lines(Math.max(0, seen - 60), seen), NOW + seen * 2000)
  expect(said(trend, NOW + 298 * 2000)).toMatch(/^[▁-▇]{15} 298 in 10 min$/)
  expect(said(trend, NOW + 298 * 2000)).not.toMatch(/^▁/)
  expect(said(logTrend(trend, lines(200, 260), NOW + 298 * 2000), NOW + 298 * 2000)).toMatch(/ 298 in/)
  // After a pause in which more than 60 lines went by, only what is known is shown.
  const late = logTrend(trend, lines(900, 960), NOW + 960 * 2000)
  expect(said(late, NOW + 960 * 2000)).toMatch(/ 60 in 5 min$/)
  const errors = activity(logTrend(undefined, lines(0, 5, 'error'), NOW + 9000), NOW + 9000)
  expect(errors.flatMap(p => (isLive(p) ? p.still : [p])).some(s => s.color === '#ff7d74')).toBe(true)
})

test('git says what is not committed and not pushed, in signs where words do not fit', () => {
  const place = {
    root: '',
    folder: '',
    branch: 'main',
    lastCommit: '',
    changed: 0,
    new: 0,
    files: [],
    ahead: 0,
    behind: 0,
    upstream: '',
    toPush: [],
  }
  const said = (over: object, room = 40) =>
    (gitItem({ ...place, ...over }, room)?.row ?? [])
      .map(p => ('text' in p ? p.text : ''))
      .join('')
      .replace(/^\S+ Git +/, '')
  expect([said({}), said({ ahead: null }), said({ changed: null }), said({ branch: '' })]).toEqual(['all pushed', 'all committed', '', ''])
  expect(said({ new: 1 })).toBe('1 new file')
  expect(said({ changed: 24, new: 1, ahead: 2 })).toBe('24 changed · 1 new · 2 to push')
  expect(said({ changed: 24, new: 1, ahead: 2, behind: 3 }, 20)).toBe('~24  +1  ↑2  ↓3')
})

test('the context forecast follows the pace and starts anew after a compaction', () => {
  const snap = reading(25) as any
  let trend = trendOf(undefined, snap, 100_000, NOW)
  trend = trendOf(trend, snap, 105_000, NOW + 10_000)
  expect(trend.context.length).toBe(1)
  expect(minutesLeft(trend, 400_000)).toBe(null)
  trend = trendOf(trend, snap, 200_000, NOW + 10 * MIN)
  expect(minutesLeft(trend, 400_000)).toBe(20)
  trend = trendOf(trend, snap, 50_000, NOW + 11 * MIN)
  expect([trend.context.length, trend.cpu.length, trend.n, minutesLeft(trend, 400_000)]).toEqual([1, 4, 4, null])
})

test('the projects of a dotnet test run are summed', () => {
  const line = (failed: number, passed: number, took: string, name: string) =>
    `Passed!  - Failed:     ${failed}, Passed:   ${passed}, Skipped:     0, Total:   ${failed + passed}, Duration: ${took} - ${name}.dll (net9.0)\n`
  const got = dotnetRun(
    `  Failed Lighthouse.Core.Prices.Never_negative [3 ms]\n${line(0, 226, '1 s', 'Lint')}${line(1, 2776, '1 m 2 s', 'Core')}`,
    NOW,
  )
  expect(got).toEqual({ name: 'dotnet', passed: 3002, failed: 1, skipped: 0, seconds: 62, at: NOW, names: ['Prices.Never_negative'] })
  expect(dotnetRun('Build succeeded.', NOW)).toBe(null)
})

for (const isRunning of [true, false]) {
  test(`the main thread ${isRunning ? 'at work runs lights over its heading' : 'at rest keeps its heading still'}`, async ($, on) => {
    seat(on, { ...DECK, main: { ...(DECK.main as object), isRunning } }, reading(25))
    const ui = await $.ui.mount(pane(110))
    const words = await lit(ui)
    // The frame moves; the word 'working' stands still beside it.
    expect([words.includes('Wavedeck '), words.includes('working'), await has(ui, /working/)]).toEqual([isRunning, false, isRunning])
    expect(await times(ui, /^Wavedeck $/)).toEqual(1)
  })
}

test('while Claude waits on the person the frame rests: the turn runs on, but nothing says busy', async ($, on) => {
  seat(on, { ...DECK, main: { ...(DECK.main as object), isRunning: true, waiting: { on: 'permission prompt', since: NOW - 3000 } } }, reading(25))
  const ui = await $.ui.mount(pane(110))
  expect([(await lit(ui)).includes('Wavedeck '), await has(ui, /waits for you/)]).toEqual([false, true])
  await ui.unmount()
})

test('light goes the whole way round the frame and has no edge', () => {
  const ring = { width: 60, rows: 40 }
  const round = roundOf(ring)
  const cells = (['top', 'right', 'bottom', 'left'] as const).flatMap(edge => {
    const places = Array.from({ length: edge === 'top' || edge === 'bottom' ? ring.width : ring.rows }, (_, i) => placeOf(edge, i, ring))
    for (const place of places) expect(place.at >= 0 && place.at < round).toBe(true)
    return places.map(place => [place.at, Math.abs(place.step)] as const)
  })
  // Every part of the way belongs to one cell.
  expect(cells.reduce((total, cell) => total + cell[1], 0)).toBe(round)
  expect(new Set(cells.map(cell => cell[0])).size).toBe(cells.length)
  // Worst case over time: the step between neighbours on a side (two steps a cell), the part at rest, and how bright it ever gets.
  const worst = { jump: 0, rest: 1, closes: 0, dimmest: 1, brightest: 0 }
  for (let seconds = 0; seconds < 60; seconds += 0.5) {
    const levels = Array.from({ length: round + 1 }, (_, at) => lightAt(at, seconds, round).level)
    for (let i = 2; i < levels.length; i += 1) worst.jump = Math.max(worst.jump, Math.abs((levels[i] ?? 0) - (levels[i - 2] ?? 0)))
    worst.rest = Math.min(worst.rest, levels.filter(l => l < 0.1).length / levels.length)
    worst.closes = Math.max(worst.closes, Math.abs((levels[0] ?? 0) - (levels[round] ?? 0)))
    worst.dimmest = Math.min(worst.dimmest, Math.max(...levels))
    worst.brightest = Math.max(worst.brightest, ...levels)
  }
  expect(worst.jump).toBeLessThan(0.3)
  expect(worst.closes).toBeLessThan(1e-6)
  expect(worst.rest).toBeGreaterThan(0.25)
  expect(worst.dimmest).toBeGreaterThan(0.75)
  expect(worst.brightest).toBeLessThanOrEqual(1)
})

test('the frame is one thin line with round corners and joints', () => {
  expect((['top', 'right', 'bottom', 'left'] as const).map(e => lineOf(e)).join('')).toBe('─│─│')
  expect((['top', 'bottom'] as const).flatMap(e => [lineOf(e, 'first'), lineOf(e, 'last')]).join('')).toBe('╭╮╰╯')
  expect(lineOf('left', '', true) + lineOf('right', '', true) + lineOf('top', '', true)).toBe('├┤─')
})

test('the light covers the frame of one panel and of two', async ($, on) => {
  seat(on, DECK, reading(25))
  for (const [columns, sides] of [
    [40, 2],
    [83, 2],
    [200, 2],
  ] as const) {
    const ui = await $.ui.mount(pane(columns))
    const waves = (await ui.findAll({ type: 'Client' })).map((c: any) => c.props?.props ?? c.props).filter((p: any) => p?.round)
    expect(new Set(waves.map((p: any) => p.round)).size).toBe(1)
    expect(waves.filter((p: any) => p.edge === 'left' || p.edge === 'right').length).toBe(sides)
    expect(waves.filter((p: any) => p.corner).length).toBe(columns >= 125 ? 8 : 4)
    const left = waves.find((p: any) => p.edge === 'left')
    expect([columns, left.joints.length > 1, left.joints.every((i: number) => i >= 0 && i < left.length)]).toEqual([columns, true, true])
    await ui.unmount()
  }
})

test('an ended limit window is 0 and not measured, and a number says how old it is', () => {
  const limit = { pct: 95, resetsAt: NOW + 10 * MIN, minutes: 300, at: NOW - 30 * MIN }
  const grid = gridOf(120)
  const text = (codex: typeof CODEX, now: number) => JSON.stringify(codexRows(codex as never, now, grid))
  const ended = text({ ...CODEX, limits: [limit] }, NOW + 20 * MIN)
  expect([
    limitNow(limit, NOW),
    limitNow(limit, NOW + 20 * MIN),
    agoWord(30 * MIN),
    agoWord(5 * 3600_000),
    agoWord(2 * 86_400_000),
    ended.includes('reset'),
    ended.includes('95%'),
    text({ ...CODEX, limits: [limit] }, NOW).includes('no reading'),
    text({ ...CODEX, limits: [limit] }, NOW).includes('as of'),
    text({ ...CODEX, limits: [{ ...limit, at: NOW - MIN } as typeof limit] }, NOW).includes('as of'),
  ]).toEqual([
    { pct: 95, resetsAt: limit.resetsAt, isReset: false },
    { pct: 0, resetsAt: null, isReset: true },
    '30 min',
    '5 h',
    '2 d',
    true,
    false,
    false,
    true,
    false,
  ])
})

// ---------------------------------------------------------------- details, optional parts, looks

const plain = (row: Row) => row.map(p => (isLive(p) ? p.still : [p]).map(x => x.text).join('')).join('')
const wordsIn = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
/** What a row shows in `width` cells: the last piece is shortened to the room the others leave. */
const shown = (row: Row, width: number) => {
  const last = row[row.length - 1]
  const total = lengthOf(row)
  if (!last || isLive(last) || total <= width) return plain(row)
  const room = Math.max(0, width - (total - [...last.text].length))
  const text = [...last.text].length <= room ? last.text : `${[...last.text].slice(0, Math.max(0, room - 1)).join('')}…`
  return plain(row.slice(0, -1)) + text
}
/** The names of facts (a quiet cell of 14) tell nothing new. */
const said = (line: Row | string) =>
  typeof line === 'string'
    ? line
    : plain(line[0] && !isLive(line[0]) && [...line[0].text].length === 14 && line[0].text.trim() ? line.slice(1) : line)
const PRIVATE_USE = /[\uE000-\uF8FF]|[\u{F0000}-\u{10FFFF}]/u
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/

const HOT = {
  ...DECK,
  usage: { ...(DECK.usage as object), tokens: 380_000 },
  receipt: { durationMs: 61_000, agents: 1, edits: 3, errors: 0, costDelta: 0.4 },
}
const FAILED = { ...EDIT_MODE, failed: 2, names: ['Prices_never_negative'], at: NOW - 3 * 86_400_000 }
const TREND = { n: 60, cpu: Array.from({ length: 60 }, (_, i) => 10 + (i % 9)), gpu: Array.from({ length: 60 }, () => 5), context: [] }
const POOR_SNAP = {
  ram: [8 * GB, 16 * GB],
  commit: null,
  cpu: 12,
  threads: 8,
  gpu: null,
  disks: [{ letter: '/', free: 100 * GB, total: 500 * GB }],
  top: [],
  place: null,
  unity: null,
  codex: null,
  gemini: null,
  error: null,
}
const NO_REMOTE = {
  root: '/home/me/lighthouse',
  folder: 'lighthouse',
  branch: 'main',
  lastCommit: '',
  changed: 0,
  new: 0,
  files: [],
  ahead: null,
  behind: 0,
  upstream: '',
  toPush: [],
}
type Scenario = { name: string; deck: Record<string, unknown>; snap: any; runs: any[] }
const SCENARIOS: Scenario[] = [
  {
    name: 'rich',
    deck: HOT,
    runs: [FAILED, { ...EDIT_MODE, name: 'dotnet', at: NOW - 60_000 }],
    snap: reading(74, {
      trend: TREND,
      gemini: GEMINI,
      unity: {
        ...UNITY,
        state: 'dialog',
        detail: 'Scene(s) Have Been Modified',
        errors: 2,
        firstError: 'A.cs:12 CS0103 no such name',
        test: FAILED,
      },
      disks: [{ letter: 'C', free: 20 * GB, total: 700 * GB }],
    }),
  },
  { name: 'normal', deck: DECK, snap: reading(25, { trend: TREND }), runs: [EDIT_MODE] },
  { name: 'poor', deck: {}, snap: POOR_SNAP, runs: [] },
  {
    name: 'no remote',
    deck: { ...DECK, receipt: null },
    snap: { ...POOR_SNAP, place: NO_REMOTE, error: 'python is not installed' },
    runs: [],
  },
]
const LONG_LOG = {
  at: NOW,
  who: 'Euler: tide table check, second pass',
  text: 'a text that is certainly longer than any row of forty columns can hold, with its end at the very last word tail',
  kind: 'info',
  agentId: null,
}
const logs = (deck: ReturnType<typeof deckOf>) =>
  [...deck.log, LONG_LOG, { ...LONG_LOG, who: 'main', text: 'short' }, { ...LONG_LOG, text: 'x\u001b[31my\u0007z' }] as typeof deck.log

/** Every item the pane can show for a scenario, with the width it is drawn in. */
const itemsOf = (scenario: Scenario, width: number): [Item, number][] => {
  const deck = deckOf(scenario.deck as never)
  const grid = gridOf(width)
  const { snap, runs } = scenario
  const both = (columns: { left: Item[]; right: Item[] }): [Item, number][] =>
    [...columns.left, ...columns.right].map(item => [item, grid.half])
  const jobs = [...agentsShown(deck.agents).shown.map(jobOfCard), ...jobsOfRuns(snap.codex?.runs ?? []), ...jobsOfRuns(snap.gemini?.runs ?? [])]
  const table = tableOf(jobs, NOW, width)
  const alone = (item: Item | null | undefined): [Item, number][] => (item ? [[item, width]] : [])
  const git = snap.place ? gitItem(snap.place, grid.half - 11) : null
  return [
    ...both(sessionRows(deck, snap, NOW, grid)),
    ...both(sessionRows(deck, snap, NOW, grid, true)),
    ...(git ? [[git, grid.half] as [Item, number]] : []),
    ...both(machineRows(snap, grid)),
    ...both(machineRows(snap, grid, true)),
    ...both(chartRows(snap, grid, 4)),
    ...both(snap.codex ? codexRows(snap.codex, NOW, grid) : { left: [], right: [] }),
    ...alone(machineItem(snap, width)),
    ...alone(checkItem(deck, width, grid)),
    ...alertItems(deck, snap, runs, NOW, width).flatMap(item => alone(item)),
    ...runs.flatMap(run => alone(testItem(run, NOW, width, runs))),
    ...jobs.flatMap(job => alone(jobItem(job, table, NOW))),
    ...logs(deck).flatMap(line => alone(logItem(line, width))),
  ]
}
const WIDTHS = [40, 62, 100, 160]

test('a row has details only where they say a word that the drawn row does not', () => {
  let withMore = 0
  let without = 0
  for (const scenario of SCENARIOS) {
    for (const width of WIDTHS) {
      for (const [item, w] of itemsOf(scenario, width)) {
        if (item.more === null) {
          without += 1
          continue
        }
        withMore += 1
        const seen = wordsIn(shown(item.row, w))
        const news = item
          .more()
          .flatMap(l => [...wordsIn(said(l))])
          .filter(x => !seen.has(x))
        expect([scenario.name, width, item.key, news.length > 0]).toEqual([scenario.name, width, item.key, true])
      }
    }
  }
  expect([withMore > 100, without > 50]).toEqual([true, true])
})

test('without Unity, Codex, tests, git, a graphics card or a commit charge nothing speaks of them', () => {
  for (const width of WIDTHS) {
    const text = itemsOf(SCENARIOS[2] as Scenario, width)
      .flatMap(([i]) => [plain(i.row), ...(i.more?.() ?? []).map(said)])
      .join('\n')
    expect([width, /codex|gemini|unity|windows|test|commit|vram|gpu/i.test(text)]).toEqual([width, false])
    expect([width, text.includes('RAM')]).toEqual([width, true])
  }
  const grid = gridOf(100)
  for (const scenario of SCENARIOS) {
    for (const columns of [
      sessionRows(deckOf(scenario.deck as never), scenario.snap, NOW, grid),
      machineRows(scenario.snap, grid),
      machineRows(scenario.snap, grid, true),
    ]) {
      expect([
        scenario.name,
        [...columns.left, ...columns.right].every(Boolean),
        Math.abs(columns.left.length - columns.right.length) <= 3,
      ]).toEqual([scenario.name, true, true])
    }
  }
})

test('a run of tests keeps every number whole and drops words, then the duration, at every width', () => {
  const run = { name: 'EditMode', passed: 1604, failed: 1, skipped: 1, seconds: 89, at: NOW - 30 * MIN, names: [] as string[] }
  let wordy = 0
  for (let width = 24; width <= 200; width += 1) {
    const row = testItem(run, NOW, width).row
    const text = plain(row)
    expect([width, lengthOf(row) <= width, /\d…/.test(text), text.includes('1604')]).toEqual([width, true, false, true])
    expect([width, text.includes('passed') ? text.includes('1:29') : true]).toEqual([width, true])
    wordy += Number(text.includes('passed'))
  }
  expect(wordy > 50 && wordy < 177).toBe(true)
  const mid = plain(testItem(run, NOW, 63).row)
  expect(mid).toMatch(/1604.*1:29 +\d\d:\d\d$/)
  expect(mid).not.toMatch(/…/)
})

test('a run of tests has details for its failed names and for what its row left out', () => {
  const lines = (r: typeof EDIT_MODE, width: number) => testItem(r, NOW, width).more?.() ?? null
  expect(lines(EDIT_MODE, 160)).toBe(null)
  expect(
    lines({ ...EDIT_MODE, failed: 1, names: ['Prices_never_negative'] }, 160)
      ?.map(said)
      .join(' '),
  ).toContain('Prices_never_negative')
  expect((lines({ ...EDIT_MODE, at: NOW - 3 * 86_400_000 }, 160) ?? []).map(said).join(' ')).toMatch(/\d\d:\d\d/)
  expect((lines(EDIT_MODE, 30) ?? []).map(said).join(' ')).toMatch(/passed/)
})

test('a part that moves posts a press only where it has a row to unfold', async ($, on) => {
  let elements: any = null
  on('ui.render', ($: any, e: any) => {
    elements = $.ui.resolve(e)
    return <elements.Text>x</elements.Text>
  })
  const host = await $.ui.mount(pane(62, 'dock', 'other'))
  await host.unmount()
  const press = (module: any, props: Record<string, unknown>) => {
    const calls = { pointers: 0, posts: [] as unknown[] }
    const held: { handler: ((e: { type: string }) => void) | null } = { handler: null }
    const surface: any = {
      elements,
      state: undefined,
      isMotionReduced: false,
      isWindowFocused: true,
      onPointer: (f: any) => {
        calls.pointers += 1
        held.handler = f
      },
      post: (m: unknown) => calls.posts.push(m),
      setState: () => undefined,
      every: () => () => undefined,
    }
    module(props, surface)
    held.handler?.({ type: 'down' })
    return calls
  }
  const parts: [string, any, Record<string, unknown>][] = [
    ['sign', Sign, { glyph: '●', color: '#8bc48c', motion: 'breathe' }],
    ['gauge', Gauge, { pct: 40, width: 6, ink: '#93add6', mark: null }],
    ['lane', Lane, { from: 1, to: 3, width: 6, color: '#8bc48c', light: '#ffffff', glyph: '━' }],
    ['clock', Clock, { since: 0, now: 1000, width: 5, color: '#ffffff' }],
    ['surge', Surge, { lead: 'working', low: '#8bc48c', light: '#ffffff' }],
  ]
  for (const [name, module, props] of parts) {
    expect([name, press(module, { ...props, row: '' })]).toEqual([name, { pointers: 0, posts: [] }])
    expect([name, press(module, { ...props, row: 'cost' })]).toEqual([name, { pointers: 1, posts: [{ row: 'cost' }] }])
  }
  expect(
    press(Wave, { edge: 'top', length: 4, at: 0, step: 1, round: 100, calm: '#777777', own: '#ffffff', lead: '', corner: '', joints: [] })
      .pointers,
  ).toBe(0)
})

test('both sets of signs are one cell wide and give rows of the same width; plain has no private-use sign', () => {
  const rows = (width: number) => SCENARIOS.flatMap(scenario => itemsOf(scenario, width).map(([i]) => i))
  for (const width of WIDTHS) {
    setLook({ icons: 'plain', palette: 'dark' })
    const plainRows = rows(width)
    const plainText = plainRows.map(item => plain(item.row)).join('\n')
    setLook({ icons: 'nerd' })
    const nerdRows = rows(width)
    const nerdText = nerdRows.map(item => plain(item.row)).join('\n')
    setLook({ icons: 'plain', palette: 'dark' })
    expect([width, plainRows.length > 100, plainRows.map(item => lengthOf(item.row)).join()]).toEqual([
      width,
      true,
      nerdRows.map(item => lengthOf(item.row)).join(),
    ])
    expect([width, PRIVATE_USE.test(plainText), PRIVATE_USE.test(nerdText)]).toEqual([width, false, true])
  }
  const widths = (icons: 'plain' | 'nerd') => {
    setLook({ icons })
    return [...Object.values(ICON), GLYPH.square, ...GLYPH.moon].map(x => [...x].length).join()
  }
  const [plainWidths, nerdWidths] = [widths('plain'), widths('nerd')]
  setLook({ icons: 'plain' })
  expect([plainWidths, plainWidths.split(',').every(width => width === '1')]).toEqual([nerdWidths, true])
  expect(ICON.model).not.toBe(ICON.unity)
})

test('in the nerd set every row starts with a nerd sign, in the plain set with none', () => {
  const heads = (icons: 'plain' | 'nerd') => {
    setLook({ icons })
    const first = SCENARIOS.flatMap(scenario =>
      itemsOf(scenario, 100)
        .filter(([i]) => /^(context|cost|model|project|branch|git|access|checks|RAM|CPU|disks|top)$/.test(i.key))
        .map(([i]) => [...plain(i.row)][0] ?? ''),
    )
    setLook({ icons: 'plain' })
    return first
  }
  const [nerd, plainHeads] = [heads('nerd'), heads('plain')]
  expect([nerd.length > 10, nerd.every(c => PRIVATE_USE.test(c))]).toEqual([true, true])
  expect([plainHeads.length > 10, plainHeads.some(c => PRIVATE_USE.test(c))]).toEqual([true, false])
})

test('control bytes of tools and agents are not drawn', () => {
  const dirty = deckOf({
    ...DECK,
    agents: [
      agent('z', 'a\u001b[31mred\u0007 task', { tools: [{ text: 'Read\u0000 x\u001b]0;t', isError: false }], answer: 'ok\u001bdone' }),
    ],
  } as never)
  const texts = SCENARIOS.flatMap(scenario =>
    itemsOf({ ...scenario, deck: { ...scenario.deck, agents: dirty.agents } }, 62).flatMap(([i]) => [
      plain(i.row),
      ...(i.more?.() ?? []).map(said),
    ]),
  )
  expect(texts.length > 100).toBe(true)
  expect(texts.filter(t => CONTROL.test(t))).toEqual([])
  expect(texts.some(t => t.includes('red'))).toBe(true)
})

const lum = (hex: string) => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5]
    .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}
const contrast = (first: string, second: string) => (Math.max(lum(first), lum(second)) + 0.05) / (Math.min(lum(first), lum(second)) + 0.05)

test('the light palette reads on white and on paper: words 4.5:1, lines 3:1, and the light stands out from the calm frame', () => {
  const words = ['text', 'label', 'quiet', 'claude', 'codex', 'gemini', 'computer', 'unity', 'good', 'warn', 'bad'] as const
  for (const ground of ['#ffffff', '#f5f2ec']) {
    for (const role of words) expect([ground, role, contrast(PALETTES.light[role], ground) >= 4.5]).toEqual([ground, role, true])
    for (const role of ['edge', 'glint'] as const)
      expect([ground, role, contrast(PALETTES.light[role], ground) >= 3]).toEqual([ground, role, true])
  }
  for (const role of words.filter(word => word !== 'unity'))
    expect([role, contrast(PALETTES.dark[role], '#1c1714') >= 4.5]).toEqual([role, true])
  for (const role of ['warn', 'bad'] as const)
    expect([role, contrast(PALETTES.light.ink, PALETTES.light[role]) >= 4.5]).toEqual([role, true])
  setLook({ palette: 'light' })
  const calm = (waveOf('top', 0, 10, { width: 60, rows: 10 }, COLORS.claude).props as { calm: string }).calm
  setLook({ palette: 'dark' })
  // The lights are Claude's hue towards the glint; their brightest stands out from the calm frame.
  expect(contrast(PALETTES.light.glint, calm) >= 1.8).toBe(true)
  expect(contrast(calm, '#ffffff') >= 2).toBe(true)
  expect(Object.keys(PALETTES.light)).toEqual(Object.keys(PALETTES.dark))
})

test('in one look no colour that only the other one has is drawn', () => {
  const coloursOf = (palette: 'dark' | 'light') => {
    setLook({ palette })
    const found = new Set<string>()
    const add = (x: unknown) => typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x) && found.add(x.toLowerCase())
    const walk = (row: Row) =>
      row.forEach(p => {
        if (isLive(p)) {
          Object.values(p.props).forEach(add)
          p.still.forEach(x => {
            add(x.color)
            add(x.back)
          })
        } else {
          add(p.color)
          add(p.back)
        }
      })
    for (const scenario of SCENARIOS) {
      for (const [i] of itemsOf(scenario, 100)) {
        walk(i.row)
        i.more?.().forEach(l => typeof l !== 'string' && walk(l))
      }
    }
    walk(working(deckOf(HOT as never), NOW, 80))
    setLook({ palette: 'dark' })
    return found
  }
  const only = (palette: 'dark' | 'light', other: 'dark' | 'light') =>
    new Set(Object.values(PALETTES[palette]).filter(color => !Object.values(PALETTES[other]).includes(color)))
  for (const [palette, other] of [
    ['light', 'dark'],
    ['dark', 'light'],
  ] as const) {
    const found = coloursOf(palette)
    expect([palette, found.size > 10]).toEqual([palette, true])
    expect([palette, [...found].filter(color => only(other, palette).has(color))]).toEqual([palette, []])
  }
})

test('a row without details is no button and a press on its place changes nothing', async ($, on) => {
  const mine = seat(on, DECK, reading(25))
  const ui = await $.ui.mount(pane(83))
  for (const key of ['test-EditMode']) {
    const found = await ui.findAll({ type: 'Button', key })
    expect([key, found.length]).toEqual([key, 0])
  }
  expect((await ui.findAll({ type: 'Button', key: 'context' })).length > 0).toBe(true)
  expect(JSON.stringify(mine.open)).toContain('"row":null')
  await ui.unmount()
})

test('with Codex, Unity, tests and git missing nothing speaks of them, down to 24 columns and without moving parts', async ($, on) => {
  seat(on, AT_REST, POOR_SNAP)
  for (const surface of ['terminal', 'vscode'] as const) {
    for (const columns of [24, 40, 62, 100, 160]) {
      const ui = await $.ui.mount({ ...pane(columns), surface })
      const isHead = await has(ui, /^Wavedeck ?$/)
      expect([
        surface,
        columns,
        isHead,
        await has(ui, /codex|gemini|unity|windows/i),
        isHead ? [] : (await ui.findAll({ type: 'Text' })).map((t: any) => t.text).slice(0, 40),
      ]).toEqual([surface, columns, true, false, []])
      if (surface === 'vscode') expect([columns, (await ui.findAll({ type: 'Client' })).length]).toEqual([columns, 0])
      await ui.unmount()
    }
  }
})

test('no sign stands for two rows within a set, in both sets', () => {
  for (const [name, set] of Object.entries(SIGN_SETS)) {
    const signs = Object.entries(set).map(([key, sign]) => [key, sign] as const)
    const doubles = signs.filter(([, sign], i) => signs.findIndex(([, other]) => other === sign) !== i).map(([key]) => key)
    expect([name, signs.length > 40, doubles]).toEqual([name, true, []])
  }
  expect([...Object.values(SIGN_SETS.plain)].filter(x => x === GLYPH.square)).toEqual([])
})

test('the context colour follows where Claude Code compacts, and its details say so', () => {
  const deckWith = (tokens: number, compactAt: number | null) =>
    deckOf({ ...DECK, usage: { ...(DECK.usage as object), tokens, window: 400_000, compactWindow: null, compactAt } } as never)
  const [withThreshold, without] = [contextOf(deckWith(300_000, 367_000)), contextOf(deckWith(300_000, null))]
  expect([withThreshold?.pct, Math.round(withThreshold?.badFrom ?? 0), Math.round(withThreshold?.warnFrom ?? 0)]).toEqual([75, 92, 82])
  expect([without?.badFrom, without?.warnFrom]).toEqual([RED_FROM, RED_FROM - 10])
  const item = contextItem(deckWith(360_000, 367_000), gridOf(62))
  const text = (item?.more?.() ?? []).map(l => (typeof l === 'string' ? l : l.map(x => ('text' in x ? x.text : '')).join(''))).join('|')
  expect([/Compacts at +367k/.test(text), /To compaction +7k/.test(text), /Free/.test(text)]).toEqual([true, true, false])
})

test('a limit whose reset time has passed is 0 and reset, for Claude and for Codex alike', () => {
  const limit = { pct: 80, resetsAt: NOW + 5 * MIN }
  expect([limitNow(limit, NOW), limitNow(limit, NOW + 6 * MIN)]).toEqual([
    { pct: 80, resetsAt: NOW + 5 * MIN, isReset: false },
    { pct: 0, resetsAt: null, isReset: true },
  ])
  const deck = (resetsAt: number) =>
    deckOf({ ...DECK, usage: { ...(DECK.usage as object), limits: [{ kind: 'five_hour', pct: 95, resetsAt }] } } as never)
  const rows = (now: number) =>
    sessionRows(deck(NOW + 5 * MIN), null, now, gridOf(110)).left.map(i => i.row.map(x => ('text' in x ? x.text : '')).join(''))
  expect([rows(NOW).some(r => r.includes('95%')), rows(NOW + 6 * MIN).some(r => /5 hours.*0%.*reset/.test(r))]).toEqual([true, true])
  expect(alertItems(deck(NOW + 5 * MIN), null, [], NOW + 6 * MIN).length).toBe(0)
  expect(alertItems(deck(NOW + 5 * MIN), null, [], NOW).length).toBe(1)
})

const inksOf = (row: Row) =>
  row.flatMap(piece => (isLive(piece) ? [...piece.still.map(cell => cell.color), piece.props.color] : [piece.color]))
const isTrouble = (ink: unknown) => ink === COLORS.warn || ink === COLORS.bad

test('stopped, paused and compiling are calm, a dialog and failed calls are red', () => {
  const unityRow = (state: string) => unityState({ ...UNITY, state, detail: '' } as never, 80)
  const job = (state: 'running' | 'done' | 'failed' | 'stopped') => ({
    id: state,
    name: 'task',
    isRequest: false,
    depth: 0,
    state,
    startedAt: NOW - MIN,
    endedAt: state === 'running' ? null : NOW,
    contextTokens: 0,
    contextPct: null,
    doing: '',
    isLastChild: false,
    more: () => [],
    tool: 'Claude' as const,
  })
  const jobRow = (state: 'running' | 'done' | 'failed' | 'stopped') => jobItem(job(state), tableOf([job(state)], NOW, 80), NOW).row
  expect(inksOf(unityRow('paused')).filter(isTrouble)).toEqual([])
  expect(inksOf(unityRow('compiling')).filter(isTrouble)).toEqual([])
  expect(inksOf(unityRow('dialog')).filter(isTrouble)).not.toEqual([])
  expect(inksOf(jobRow('stopped')).filter(isTrouble)).toEqual([])
  expect(inksOf(jobRow('done')).filter(isTrouble)).toEqual([])
  expect(inksOf(jobRow('failed')).filter(ink => ink === COLORS.bad).length).toBeGreaterThan(0)
  const failedCalls = working(deckOf(DECK as never), NOW, 100).filter(piece => !isLive(piece) && piece.text === '2 failed calls')
  expect(failedCalls.map(piece => !isLive(piece) && piece.color)).toEqual([COLORS.bad])
})

/** The switches are the frame's buttons, not rows'. */
const isFrames = (key: string) => key.startsWith('switch-')

const POINTER_CASES = [
  ['with everything', DECK, reading(25)],
  ['with little', {}, POOR_SNAP],
] as const

for (const [label, deck, snap] of POINTER_CASES) {
  test(`a pointer stands only at rows that open, ${label}`, async ($, on) => {
    seat(on, deck, snap)
    for (const columns of [62, 83]) {
      const ui = await $.ui.mount(pane(columns))
      const pointers = (await ui.findAll({ type: 'Text', text: new RegExp(`^${ICON.opens}$`) })).length
      const buttons = (await ui.findAll({ type: 'Button' })).filter((button: any) => !/:\d+$/.test(button.key) && !isFrames(button.key))
      expect([columns, pointers > 0, pointers]).toEqual([columns, true, buttons.length])
      await ui.unmount()
    }
  })
}

test('an alert keeps its key and its open details when other alerts come and go', async ($, on) => {
  const unity = { ...UNITY, errors: 2, firstError: 'A.cs:12 CS0103 no such name' }
  const keys = (snap: unknown) => alertItems(deckOf(DECK as never), snap as never, [], NOW, 110).map(item => item.key)
  expect(keys(reading(74, { unity }))).toEqual(['alert-memory', 'alert-unity-errors'])
  expect(keys(reading(25, { unity }))).toEqual(['alert-unity-errors'])
  const mine = seat(on, DECK, reading(74, { unity }))
  let ui = await $.ui.mount(pane(110))
  await ui.press({ key: 'alert-unity-errors' })
  await ui.unmount()
  mine.snap = { shape: 'snap-5', value: reading(25, { unity }) }
  ui = await $.ui.mount(pane(110))
  expect(await unfolds(ui, 'alert-unity-errors', /keeps running the last scripts/)).toBe(true)
  await ui.unmount()
})

const DOTNET_CASES = [
  ['an old dotnet run raises no alert', NOW - 60 * MIN, false],
  ['a fresh dotnet run that failed raises one', NOW - MIN, true],
] as const

for (const [name, at, isAlert] of DOTNET_CASES) {
  test(name, async ($, on) => {
    const dotnet = { name: 'dotnet', passed: 10, failed: 2, skipped: 0, seconds: 3, at, names: ['Prices.Never_negative'] }
    seat(on, DECK, reading(25), dotnet)
    const ui = await $.ui.mount(pane(110))
    expect([await has(ui, /2 dotnet tests failed/), await has(ui, /dotnet/)]).toEqual([isAlert, true])
    await ui.unmount()
  })
}

test('a full context asks for /compact only where Claude Code does not compact by itself', () => {
  const deckWith = (tokens: number, compactAt: number | null) =>
    deckOf({ ...DECK, usage: { ...(DECK.usage as object), tokens, window: 400_000, compactWindow: null, compactAt } } as never)
  const alertText = (deck: ReturnType<typeof deckOf>) => alertItems(deck, null, [], NOW, 200).map(item => plain(item.row))
  const [alone] = alertText(deckWith(380_000, null))
  expect(alone).toContain('Context is 95% full')
  expect(alone).toContain('run /compact to make room')
  expect(alertText(deckWith(380_000, 390_000))).toEqual([])
  expect(alertText(deckWith(390_000, 380_000))).toEqual([])
  expect(alertText(deckWith(300_000, null))).toEqual([])
})

const sized = (request: ReturnType<typeof pane>, bodyRows: number) => ({
  ...request,
  props: { ...request.props, scroll: { offset: 0, bodyRows } },
})

/** The running work of Codex, whatever heading it stands under. */
const CODEX_RUNS = /harbour-review/

const OPEN_CASES = [
  ['a short pane keeps what runs and gives running agents their room', null],
  ['an unfolded row does not push running agents out, its details give way first', 'context'],
] as const

for (const [name, open] of OPEN_CASES) {
  test(name, async ($, on) => {
    const mine = seat(on, DECK, reading(25))
    if (open) {
      const first = await $.ui.mount(pane(62))
      await first.press({ key: open })
      await first.unmount()
    }
    expect(JSON.stringify(mine.open)).toContain(open ? `"row":"${open}"` : '"row":null')
    for (let bodyRows = 9; bodyRows <= 45; bodyRows += 1) {
      const ui = await $.ui.mount(sized(pane(62), bodyRows))
      const agents = await has(ui, /Keeper A/)
      const codex = await has(ui, CODEX_RUNS)
      const less = (await has(ui, /EditMode/)) || (await has(ui, /^Computer $/)) || (await has(ui, /^Log $/))
      expect([bodyRows, agents || !less, codex || !less]).toEqual([bodyRows, true, true])
      await ui.unmount()
    }
  })
}

const OPENED_IN_LOW_WINDOW = [
  ['context', /tokens$|^… make the window taller/],
  ['git', /Not committed|lamp\.py/],
  ['job-a', /Kind|Started/],
] as const

for (const [key, detail] of OPENED_IN_LOW_WINDOW) {
  test(`a press on ${key} shows its details in a low window too, beside what runs`, async ($, on) => {
    seat(on, DECK, reading(25))
    const first = await $.ui.mount(sized(pane(84), 60))
    await first.press({ key })
    await first.unmount()
    for (let bodyRows = 17; bodyRows <= 40; bodyRows += 1) {
      const ui = await $.ui.mount(sized(pane(84), bodyRows))
      const opened = await unfolds(ui, key, detail)
      expect([bodyRows, opened, await has(ui, /2 running/)]).toEqual([bodyRows, true, true])
      await ui.unmount()
    }
  })
}

test('a list of the running jobs alone ends its branch at the last one shown', () => {
  const jobs = jobsOfRuns([
    run('c1', 'parent'),
    run('c2', 'running child', { parent: 'c1' }),
    run('c3', 'finished child', { parent: 'c1', status: 'done', endedAt: NOW - MIN }),
  ] as never)
  expect(jobs.map(job => job.isLastChild)).toEqual([true, false, true])
  expect(withLastChildren(jobs.filter(job => job.state === 'running')).map(job => job.isLastChild)).toEqual([true, true])
})

test('the runs of all tools share one table that says whose each is, what runs first; in a narrow pane each tool has its section', async ($, on) => {
  seat(on, DECK, reading(25, { gemini: GEMINI }))
  for (const columns of [62, 83, 160]) {
    const ui = await $.ui.mount(pane(columns))
    await expectAll(ui, [/^Work $/, /^ Gemini +$/, /^ Codex +$/, /Check the lamp colours/, /└ research/])
    await expectAll(ui, [/^Gemini $/, /^Codex $/], false)
    await ui.unmount()
  }
  const ui = await $.ui.mount(pane(47))
  await expectAll(ui, [/^Gemini $/, /gemini-helium-high/, /Check the lamp colours/, /└ research/, /^Codex $/])
  await ui.unmount()
  const parent = { ...run('c1', 'parent'), status: 'done', endedAt: NOW }
  const jobs = [...jobsOfRuns([parent, run('c2', 'child', { parent: 'c1' })] as never, 'Codex'), ...jobsOfRuns([{ ...parent, id: 'g0' }, run('g1', 'alone')] as never, 'Gemini')]
  // A run that is over keeps its place above a child that still works.
  expect(workOf(jobs).map(job => job.id)).toEqual(['c1', 'c2', 'g1', 'g0'])
})

test('another tool is in use while it runs and for ten minutes after', () => {
  const ended = (minutes: number) => run(`m${minutes}`, 'task', { status: 'done', startedAt: NOW - 60 * MIN, endedAt: NOW - minutes * MIN })
  const runs = [run('now', 'task', { startedAt: NOW - 300 * MIN }), ended(9), ended(10)]
  expect(runsInUse(runs as never, NOW).map(({ id }) => id)).toEqual(['now', 'm9'])
})

test('a long request is cut, so that the lanes and the tokens of every table stay', () => {
  const request = 'You are a second model: review the checkout totals for rounding mistakes and say which rule breaks'
  const agentJob = jobOfCard(agent('a', 'Price rounding') as never)
  const [long] = jobsOfRuns([run('c1', request)] as never)
  const table = tableOf([agentJob, long!], NOW, 77)
  expect([table.lane >= 6, table.hasTokens]).toEqual([true, true])
  expect(said(long!.more()[0]!)).toBe(request)
})

test('a log row that is too narrow shortens the paths in it, never the file; its details have the whole', () => {
  const line = { at: NOW, who: 'main', text: 'Edit src/cart/price.ts', agentId: null, kind: 'info' as const }
  const textAt = (width: number) => logItem(line, width).row.map(p => (isLive(p) ? '' : p.text)).pop()
  expect([60, 37, 30].map(textAt)).toEqual(['Edit src/cart/price.ts', 'Edit …/cart/price.ts', 'Edit price.ts'])
  expect(logItem(line, 30).more?.()).toContain('Edit src/cart/price.ts')
  expect(fittingPaths('one or two/three', () => false)).toBe('one or two/three')
})

test('a running agent says after its name what it does last, where the name leaves room; one that is over says nothing', () => {
  const tools = [{ tool: 'Read', text: 'Read → src/a.ts', isError: false }, { tool: 'Edit', text: 'Edit → src/cart.ts', isError: false }]
  const rowAt = (width: number, over: object) => {
    const job = jobOfCard(agent('a', 'Price rounding', { tools, ...over }) as never)
    return said(jobItem(job, tableOf([job], NOW, width), NOW).row)
  }
  expect(rowAt(80, {})).toMatch(/Price rounding  Edit src\/cart\.ts /)
  expect(rowAt(45, {})).toMatch(/Price rounding  Edit cart\.ts /)
  expect(rowAt(34, {})).toContain('Price rounding')
  expect(rowAt(34, {})).not.toContain('Edit')
  expect(rowAt(80, { endedAt: NOW, status: 'done' })).not.toContain('Edit')
})

test('the cost says what the running turn has cost so far and what the cache served, as far as there is room', () => {
  const costAt = (width: number, isRunning: boolean, costAtStart: number | null) => {
    const base = deckOf(DECK as never)
    const deck = { ...base, main: { ...base.main, isRunning }, turn: { ...base.turn, costAtStart } }
    return said(sessionRows(deck, null, NOW, gridOf(width)).left.find(item => item.key === 'cost')!.row).trim()
  }
  expect(costAt(120, true, 11.45)).toMatch(/\$12\.30  \+\$0\.85 this turn/)
  expect(costAt(120, true, 12.295)).not.toContain('this turn')
  expect(costAt(120, true, null)).not.toContain('this turn')
  expect(costAt(120, false, 11.45)).not.toContain('this turn')
  expect(costAt(24, true, 11.45)).toMatch(/\$12\.30$/)
})

test('a run whose task is not written down yet is starting; one that never got that far has its folder for a name', () => {
  const nameOf = (over: object) => jobsOfRuns([run('c1', '', over)] as never)[0]?.name
  expect(nameOf({ ctx: 0 })).toBe('starting…')
  expect(nameOf({ ctx: 0, status: 'stopped', endedAt: NOW })).toBe('lighthouse')
  expect(nameOf({})).toBe('lighthouse')
})

test('an old limit of Codex steps back: no forecast, a quiet bar, its age in hours up to two days', () => {
  const limitAt = (at: number) => {
    const item = codexRows({ ...CODEX, limits: [{ pct: 55, resetsAt: NOW + 4 * 1440 * MIN, minutes: 10_080, at }] } as never, NOW, gridOf(83)).left[0]!
    return { text: (item.more?.() ?? []).map(said).join('|'), colours: JSON.stringify(item.row) }
  }
  const [fresh, old] = [limitAt(NOW - MIN), limitAt(NOW - 43 * 60 * MIN)]
  expect([/runs out|by then/.test(fresh.text), /runs out|by then/.test(old.text), /43 h/.test(old.text)]).toEqual([true, false, true])
  expect([fresh.colours.includes(COLORS.codex), old.colours.includes(COLORS.codex)]).toEqual([true, false])
})

const weekOf = (pct: number) => ({ pct, resetsAt: NOW + 4 * 1440 * MIN, minutes: 10_080, at: NOW - 30 * MIN })

test('a tool that has not run keeps its limits on the pane, without its old runs, and still warns from 90%', async ($, on) => {
  const limits = [weekOf(91), { ...weekOf(40), minutes: 300, resetsAt: NOW + 60 * MIN }]
  const old = run('old', 'harbour-review-0', { status: 'done', startedAt: NOW - 30 * MIN, endedAt: NOW - 11 * MIN })
  seat(on, { ...DECK, agents: [] }, reading(25, { codex: { ...CODEX, runs: [old] }, gemini: { limits, runs: [] } }))
  for (const columns of [24, 47, 83, 160]) {
    const ui = await $.ui.mount(pane(columns))
    for (const key of ['codex-300', 'codex-10080', 'gemini-300', 'gemini-10080']) {
      expect([columns, key, (await ui.find({ type: 'Button', key })) !== undefined]).toEqual([columns, key, true])
    }
    expect([columns, await ui.find({ type: 'Button', key: 'idle-tools' })]).toEqual([columns, undefined])
    await expectAll(ui, [/last \d+ min/, /harbour-review-0/], false)
    await ui.unmount()
  }
  const ui = await $.ui.mount(pane(83))
  await expectAll(ui, [/Gemini 7 days/])
  await ui.unmount()
})

test('a tool that is installed but has told no limits is one quiet row, which says how to get them', async ($, on) => {
  const nothing = { limits: [], runs: [] }
  seat(on, { ...DECK, agents: [] }, reading(25, { codex: { ...CODEX, ...nothing }, gemini: { ...GEMINI, ...nothing } }))
  for (const columns of [24, 47, 83, 160]) {
    const ui = await $.ui.mount(pane(columns))
    expect([columns, (await ui.find({ type: 'Button', key: 'idle-tools' })) !== undefined, await has(ui, /Codex · Gemini/)]).toEqual([columns, true, true])
    await ui.unmount()
  }
  let ui = await $.ui.mount(pane(83))
  await expectAll(ui, [/Idle/])
  await ui.press({ key: 'idle-tools' })
  await ui.unmount()
  ui = await $.ui.mount(pane(83))
  expect(await unfolds(ui, 'idle-tools', /wavedeck limits/)).toBe(true)
  await ui.unmount()
})

test('a limit of the other models in agy warns under their name, beside one of Gemini', async ($, on) => {
  const limits = [weekOf(92), { ...weekOf(95), isOther: true }]
  seat(on, { ...DECK, agents: [] }, reading(25, { codex: null, gemini: { ...GEMINI, limits } }))
  const ui = await $.ui.mount(pane(83))
  for (const text of [/Gemini 7 days/, /Claude\/GPT in agy 7 days/]) expect(await ui.find({ type: 'Text', text })).toBeDefined()
  await ui.unmount()
})

test('what is used ahead of the time is yellow in the terminal from any level, and under 75% nothing else is', () => {
  const drawn = (pct: number, passedPct: number, at = NOW) => {
    const limits = [{ pct, resetsAt: NOW + (1 - passedPct / 100) * 300 * MIN, minutes: 300, at }]
    const row = codexRows({ ...CODEX, limits } as never, NOW, gridOf(83)).left[0]!.row
    const cells = row.flatMap(part => (isLive(part) ? part.still : []))
    const number = row.flatMap(part => (isLive(part) ? [] : [part])).find(part => /^ +\d+%$/.test(part.text))
    expect([cells.length > 0, number !== undefined]).toEqual([true, true])
    return [cells.some(cell => cell.color === COLORS.warn), cells.some(cell => cell.color === COLORS.codex), number?.color === COLORS.warn]
  }
  expect(drawn(60, 20)).toEqual([true, true, true])
  expect(drawn(60, 70)).toEqual([false, true, false])
  expect(drawn(60, 59)).toEqual([false, true, false])
  expect(drawn(60, 1)).toEqual([false, true, false])
  expect(drawn(60, 20, NOW - 30 * MIN)).toEqual([false, false, false])
})

test('a low limit of Gemini has its bar and no warning', async ($, on) => {
  seat(on, { ...DECK, agents: [] }, reading(25, { codex: null, gemini: { ...GEMINI, limits: [weekOf(11)] } }))
  const ui = await $.ui.mount(pane(83))
  expect(await ui.find({ type: 'Text', text: /Gemini 7 days/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^ +11%$/ })).toBeDefined()
  await ui.unmount()
})

test('the span of the lanes stands in the heading of a section that has lanes', async ($, on) => {
  seat(on, { ...DECK, agents: [] }, reading(25, { codex: { ...CODEX, runs: [] }, gemini: GEMINI }))
  const ui = await $.ui.mount(pane(83))
  expect((await ui.findAll({ type: 'Text', text: /last \d+ min/ })).length).toBe(1)
  await ui.unmount()
})

test('a run of another tool unfolds into its context, its tokens and the last things it did', () => {
  const linesOf = (over: object) => (jobsOfRuns([run('c1', 'review', over)] as never)[0]?.more() ?? []).map(line => (typeof line === 'string' ? line : plain(line)))
  const lines = linesOf({})
  for (const line of [/^Context +74k of 475k, 16%$/, /^Tokens +400k in, 6k out$/, /^From cache +86%$/, /Shell → npm test$/])
    expect([String(line), lines.filter(found => line.test(found)).length]).toEqual([String(line), 1])
  const unknown = linesOf({ window: 0, sent: 0, tools: [] }).join('|')
  expect([unknown.includes('review'), /Context|Tokens|→/.test(unknown)]).toEqual([true, false])
})

test('a credential in what another tool was asked, ran or answered is masked as the reading comes in', () => {
  const key = 'sk-abcdefgh12345678'
  const leaky = run('r', `use ${key}`, { answer: `used ${key}`, tools: [{ tool: 'Shell', text: `Shell → login ${key}`, isError: false }] })
  const snap = parseSnap(JSON.stringify(reading(25, { codex: { ...CODEX, runs: [leaky] }, gemini: { runs: [leaky] } })))
  const texts = [snap?.codex, snap?.gemini].map(tool => JSON.stringify(tool?.runs))
  for (const text of texts) expect([text?.includes(key), text?.match(/•••/g)?.length]).toEqual([false, 3])
})

test('a section that must leave while something runs in it keeps its heading line', () => {
  const sizes = [
    { full: 6, lean: 3, rank: 1 },
    { full: 5, lean: 2, rank: 2, isLive: true },
    { full: 5, lean: 1, rank: 4 },
  ]
  expect(planOf(sizes, 7).isHeadOnly).toEqual([false, true, false])
  expect(planOf(sizes, 7).isHidden).toEqual([false, false, true])
  expect(planOf(sizes, 40).isHeadOnly).toEqual([false, false, false])
})

test('a pointer stands once at a chart, whatever its height', async ($, on) => {
  const trend = { n: 60, cpu: Array.from({ length: 60 }, () => 10), gpu: Array.from({ length: 60 }, () => 5), context: [] }
  seat(on, DECK, reading(25, { trend }))
  const ui = await $.ui.mount(pane(130))
  const chartRows = (await ui.findAll({ type: 'Button' })).filter((button: any) => /^chart-CPU-\d+$/.test(button.key))
  expect(chartRows.length).toBeGreaterThan(1)
  const pointers = await ui.findAll({ type: 'Text', text: new RegExp(`^${ICON.opens}$`) })
  const buttons = (await ui.findAll({ type: 'Button' })).filter(
    (button: any) => !/:\d+$/.test(button.key) && !isFrames(button.key) && !/^chart-.*-[1-9]\d*$/.test(button.key),
  )
  expect(pointers.length).toBe(buttons.length)
  await ui.unmount()
})

const flatText = (node: any): string =>
  typeof node === 'string' || typeof node === 'number' ? String(node) : (node?.children ?? []).map(flatText).join('')

const boxTexts = (node: any): string[] =>
  typeof node === 'object' && node ? [...(node.type === 'Box' ? [flatText(node)] : []), ...(node.children ?? []).flatMap(boxTexts)] : []

test('a pointer stands next to the frame where the padding is two cells, and only open rows have one where it is one', async ($, on) => {
  seat(on, DECK, reading(25))
  const wide = await $.ui.mount(pane(83))
  const wideTexts = boxTexts(await wide.drawn())
  const has = (texts: string[], part: string) => texts.some(text => text.includes(part))
  expect([has(wideTexts, `│${ICON.opens} `), has(wideTexts, ` │${ICON.opens} `), has(wideTexts, `│ ${ICON.opens}`)]).toEqual([
    true,
    true,
    false,
  ])
  await wide.unmount()
  const narrow = await $.ui.mount(pane(50))
  const closed = boxTexts(await narrow.drawn())
  expect([has(closed, ICON.opens), has(closed, ICON.opened)]).toEqual([false, false])
  await narrow.press({ key: 'context' })
  await narrow.unmount()
  const open = await $.ui.mount(pane(50))
  const opened = boxTexts(await open.drawn())
  expect([has(opened, ICON.opens), has(opened, ICON.opened)]).toEqual([false, true])
  await open.unmount()
})

test('unfolded details do not repeat the name of their row in bold', async ($, on) => {
  seat(on, DECK, reading(25))
  const first = await $.ui.mount(pane(83))
  await first.press({ key: 'context' })
  await first.unmount()
  const ui = await $.ui.mount(pane(83))
  const parts = (await ui.findAll({ type: 'Client' })).flatMap((client: any) => client.props?.props?.parts ?? [])
  expect([parts.length > 0, parts.some((part: any) => part.bold)]).toEqual([true, false])
  await ui.unmount()
})

test('a tall chart uses most of its width from the first readings on and says its real peak', () => {
  for (const [count, width] of [
    [50, 121],
    [200, 121],
    [240, 60],
  ] as const) {
    const values = Array.from({ length: count }, (_, i) => 5 + (i % 7))
    const rows = tallChart('i', 'CPU', [], values, count, width, 4)
    const empty = (rows[3] ?? []).filter(piece => !isLive(piece) && piece.color === COLORS.track).map(piece => lengthOf([piece]))
    expect(Math.max(0, ...empty)).toBeLessThan(width * 0.2)
    expect(rows.map(plain).join('\n')).toContain('peak 11%')
  }
})

test('a new reading moves a tall chart and redraws none of its older cells', () => {
  const readings = Array.from({ length: 241 }, (_, i) => 20 + ((i * 37) % 60))
  const bottomOf = (count: number) => {
    const rows = tallChart('i', 'CPU', [], readings.slice(count - 200, count), count, 60, 4)
    return rows.map(row => plain(row).slice(-40, -1))
  }
  expect(bottomOf(226)).toEqual(bottomOf(227))
})

test('the two windows of a tool share a row under one heading, and one alone keeps its column', async ($, on) => {
  const mine = seat(on, DECK, null)
  const week = { pct: 12, resetsAt: NOW + 90 * 60 * MIN, minutes: 10_080, at: NOW }
  for (const limits of [[{ ...week, minutes: 300, resetsAt: NOW + 60 * MIN }, week], [week]]) {
    mine.snap = { shape: 'snap-5', value: reading(25, { codex: null, gemini: { limits, runs: GEMINI.runs } }) }
    const ui = await $.ui.mount(pane(83))
    expect([limits.length, await times(ui, /5 hours +7 days/), await times(ui, /^ +Gemini +$/)]).toEqual([limits.length, 1, 1 + 1])
    const drawnKeys = (await ui.findAll({ type: 'Button' })).map((button: any) => button.key as string).filter(key => /^gemini-\d+$/.test(key))
    expect(drawnKeys).toEqual(limits.map(({ minutes }) => `gemini-${minutes}`))
    await ui.unmount()
  }
})

test('the table of limits keeps every number and reset whole, in each language, or is not drawn', () => {
  for (const { limits } of [en, uk, zhHans]) {
    const gauge = (tool: string, icon: 'hours' | 'days', detail: string) => ({
      key: `${tool}-${icon}`, row: [], more: null, tool, toolInk: COLORS.gemini, isFirst: icon === 'hours',
      face: { kind: 'gauge' as const, icon, name: icon === 'hours' ? limits.fiveHours : limits.sevenDays, pct: 64, own: COLORS.gemini, ink: COLORS.gemini, mark: 40, detail: [piece(detail, COLORS.warn)] },
    })
    const items = [gauge('Claude', 'hours', '→ 15:42'), gauge('Claude', 'days', '→ 15:42'), gauge(limits.otherModels, 'hours', limits.lastsFor('46 h')), gauge(limits.otherModels, 'days', '→ 15:42')]
    let drawnAt = 0
    for (let width = 56; width <= 120; width += 1) {
      const made = matrixOf(items, width)
      if (!made) continue
      drawnAt += 1
      expect([width, made.widths[0] + 3 + made.widths[1] <= width]).toEqual([width, true])
      for (const { left, right } of made.rows) expect([width, lengthOf(left!.row) <= made.widths[0], lengthOf(right!.row) <= made.widths[1]]).toEqual([width, true, true])
    }
    expect(drawnAt).toBeGreaterThan(30)
  }
})

test('a forecast keeps the bars of the table as long as they were, and the reset stands beside it where they stay long', () => {
  const tableAt = (width: number, pct: number) => {
    const limits = [{ pct, resetsAt: NOW + 180 * MIN, minutes: 300, at: NOW }, { pct: 10, resetsAt: NOW + 4 * 1440 * MIN, minutes: 10_080, at: NOW }]
    const { left, right } = codexRows({ ...CODEX, limits } as never, NOW, gridOf(width))
    const items = [...left, ...right].map(item => ({ ...item, face: item.face as never, tool: 'Codex', toolInk: COLORS.codex, isFirst: true }))
    const row = matrixOf(items, width)!.rows[0]!.left!.row
    return { bar: row.find(isLive)!.width, text: plain(row) }
  }
  const [calm, ahead, wide] = [tableAt(77, 30), tableAt(77, 70), tableAt(120, 70)]
  expect([ahead.bar, /≈51 min left *$/.test(ahead.text)]).toEqual([calm.bar, true])
  expect([wide.bar >= 10, /≈51 min left → \d\d:\d\d *$/.test(wide.text)]).toEqual([true, true])
})

test('a limit used ahead of its time says how long it lasts, from half of it on and not from an old reading', () => {
  const HOURS = 60 * MIN
  const said = (pct: number, passed: number, age = 0) => {
    const row = lastsFor(pct, NOW + 5 * HOURS * (1 - passed / 100), 5 * HOURS, NOW, NOW - age)
    return row && plain(row)
  }
  // 80% in three hours: the rest lasts 45 minutes, and the reset is two hours away.
  expect(said(80, 60)).toContain('45 min')
  expect([said(49, 20), said(60, 60), said(100, 60), said(80, 60, 90 * MIN)]).toEqual([null, null, null, null])
})

test('a little used in a window that has just begun is a lit cell, not hidden by the mark of the time', () => {
  const inks = (pct: number) => cellsOf(pct, 7, COLORS.gemini, 0, 1).map(cell => [cell.text[0], cell.color])
  expect(inks(12)[0]).toEqual(['▃', COLORS.gemini])
  expect(inks(0)[0]).toEqual(['|', COLORS.text])
})

test("agy's limits for other makers' models stand under their name in the terminal too, and open on their own", async ($, on) => {
  const limit = { pct: 12, resetsAt: NOW + 90 * 60 * MIN, minutes: 10_080, at: NOW }
  const limits = [limit, { ...limit, pct: 80, resetsAt: NOW + 4 * 60 * MIN, minutes: 300, isOther: true }, { ...limit, pct: 95, isOther: true }]
  const mine = seat(on, DECK, reading(25, { codex: null, gemini: { plan: '', limits, runs: GEMINI.runs } }))
  for (const columns of [47, 83]) {
    const ui = await $.ui.mount(pane(columns))
    await expectAll(ui, [/^ *Claude\/GPT in agy *$/, /80%/, /95%/])
    for (const key of ['gemini-10080', 'gemini-other-300', 'gemini-other-10080']) expect(await ui.find({ type: 'Button', key })).toBeDefined()
    await ui.unmount()
  }
  mine.snap = { shape: 'snap-5', value: reading(25, { codex: null, gemini: { plan: '', limits: [limit], runs: GEMINI.runs } }) }
  const ui = await $.ui.mount(pane(83))
  await expectAll(ui, [/^ *Claude\/GPT in agy *$/], false)
})

test('the children of a Codex run branch with ├ and end with └', () => {
  const runs = [
    run('c1', 'parent'),
    run('c2', 'older child', { parent: 'c1', startedAt: NOW - 5 * MIN }),
    run('c3', 'newer child', { parent: 'c1', startedAt: NOW - MIN }),
  ]
  const jobs = jobsOfRuns(runs as never)
  const table = tableOf(jobs, NOW, 100)
  const lines = jobs.map(job => plain(jobItem(job, table, NOW).row))
  expect(lines.map(text => /[├└]/.exec(text)?.[0] ?? '')).toEqual(['', '├', '└'])
})

// ---------------------------------------------------------------- surfaces that draw a Button's label alone

test('on VS Code a row is text and its name is the button, as a chip; its press still unfolds the row', async ($, on) => {
  seat(on, DECK, reading(25))
  const vscode = () => $.ui.mount({ ...pane(83), surface: 'vscode' })
  let ui = await vscode()
  expect((await ui.find({ type: 'Button', key: 'context' }))?.props?.label).toBe('Context')
  const labels = (await ui.findAll({ type: 'Button' })).map((button: any) => String(button.props?.label ?? ''))
  // Every button is a name: words, short, no sign standing for a press.
  expect([labels.length > 10, labels.filter(label => !/^[\p{L}\p{N}].*[\p{L}\p{N}]$/u.test(label) || /[▸▾└├│]/u.test(label))]).toEqual([true, []])
  expect(labels).toContain('Euler: tide table check')
  expect(await ui.find({ type: 'Text', text: /^[▸▾]$/ })).toBeUndefined()
  await ui.press({ key: 'context' })
  await ui.unmount()
  ui = await vscode()
  expect(await unfolds(ui, 'context', /2 times/)).toBe(true)
  await ui.unmount()
  const terminal = await $.ui.mount(pane(83))
  expect(String((await terminal.find({ type: 'Button', key: 'context' }))?.props?.label ?? '')).toMatch(/Context/)
})

test('Nerd Font icons are drawn on the terminal only: the editor draws in a face of its own', { options: { icons: 'nerd' } }, async ($, on) => {
  seat(on, DECK, reading(25))
  const privateUse = async (surface: string) => {
    const ui = await $.ui.mount({ ...pane(83), surface })
    const found = (await ui.findAll({ type: 'Text', text: PRIVATE_USE })).length
    await ui.unmount()
    return found
  }
  const terminal = await privateUse('terminal')
  const vscode = await privateUse('vscode')
  const again = await privateUse('terminal')
  expect([terminal > 0, vscode, again]).toEqual([true, 0, terminal])
})

test('a terminal whose font is known to have no icons draws the plain signs, whatever the option says', { options: { icons: 'nerd' } }, async ($, on) => {
  seat(on, DECK, reading(25, { hasIcons: false }))
  const ui = await $.ui.mount({ ...pane(83), surface: 'terminal' })
  expect((await ui.findAll({ type: 'Text', text: PRIVATE_USE })).length).toBe(0)
  await expectAll(ui, [/^⊙ notify$/])
  await ui.unmount()
  expect([undefined, null, true, false].map(has => iconsFor('terminal', 'nerd', has))).toEqual(['nerd', 'nerd', 'nerd', 'plain'])
})

test('a row is cut where it passes its width, though the piece that passes it is not the last', () => {
  const row = [piece('  Icons    ', 'a'), piece('nicer ones: ', 'b'), piece('/wavedeck font', 'c')]
  const fitted = fitRow(row, 20)
  expect([lengthOf(fitted), fitted.map(p => (isLive(p) ? '' : p.text))]).toEqual([20, ['  Icons    ', 'nicer on…']])
  expect(fitRow(row, 11).map(p => (isLive(p) ? '' : p.text))).toEqual(['  Icons    '])
  expect(fitRow(row, 40)).toBe(row)
})

test('on VS Code every sign of a piece of art stands in a cell of its own, and words stay whole', async ($, on) => {
  seat(on, DECK, reading(25))
  const ui = await $.ui.mount({ ...pane(83), surface: 'vscode' })
  const loose: string[] = []
  let held = 0
  const walk = (node: any, inCell: boolean) => {
    if (!node || typeof node !== 'object') return
    if (node.type === 'Text') {
      const text = (node.children ?? []).filter((c: unknown) => typeof c === 'string').join('')
      const isArt = !/[\p{L}\p{N}]/u.test(text) && text.trim().length > 0
      if (inCell) held += 1 + (text.length === 1 ? 0 : 1000)
      else if (isArt && !/^[\s─│╭╮╰╯├┤]*$/u.test(text)) loose.push(text)
      return
    }
    const isCell = node.type === 'Box' && node.props?.width === 1
    for (const child of node.children ?? []) walk(child, isCell)
  }
  walk(await ui.drawn(), false)
  expect([held > 20 && held < 1000, loose]).toEqual([true, []])
  expect(await has(ui, /75%/)).toBe(true)
})

test('the text of a row is cut into runs on the grid and single signs', () => {
  expect(gridParts('→ 02:20 Привіт…')).toEqual([{ text: '→ 02:20 Привіт…', isCell: false }])
  expect(gridParts('◑ ')).toEqual([
    { text: '◑', isCell: true, isClipped: false },
    { text: ' ', isCell: true, isClipped: false },
  ])
  expect(gridParts('■■▫ ▁')).toEqual([
    { text: '■', isCell: true, isClipped: true },
    { text: '■', isCell: true, isClipped: true },
    { text: '▫', isCell: true, isClipped: false },
    { text: ' ', isCell: true, isClipped: false },
    { text: '▁', isCell: true, isClipped: false },
  ])
})

test('on VS Code, whose face is proportional, each section stands in a box the surface frames, with no frame drawn in characters', async ($, on) => {
  seat(on, DECK, reading(25))
  const look = async (surface: string): Promise<[number, boolean, boolean]> => {
    const ui = await $.ui.mount({ ...pane(83), surface })
    const tree = JSON.stringify(await ui.drawn())
    const toggle = await ui.find({ type: 'Button', key: 'switch-sound' })
    await ui.unmount()
    const boxes = (tree.match(/"borderStyle":"round"/g) ?? []).length
    const corners = /[╭╮╰╯├┤]/.test(tree)
    return [boxes, corners, toggle !== undefined]
  }
  const [boxes, corners, hasSwitches] = await look('vscode')
  // Wavedeck, agents, Codex, Unity, Computer and Log, each in its own box; the switches stand under them.
  expect([boxes >= 5, corners, hasSwitches]).toEqual([true, false, true])
  expect([(await look('terminal'))[0], (await look('terminal'))[2]]).toEqual([0, true])
})

test('on VS Code the columns line up as on the terminal: name chips of a section hold the same cells, spaces are cells, and each frame has its colour', async ($, on) => {
  seat(on, DECK, reading(25))
  const ui = await $.ui.mount({ ...pane(83), surface: 'vscode' })
  const tree = (await ui.drawn()) as any
  await ui.unmount()
  const chips = new Map<string, unknown>()
  const spaced: string[] = []
  const frames: string[] = []
  const walk = (node: any, isInButton: boolean) => {
    if (!node || typeof node !== 'object') return
    const kids: any[] = node.children ?? []
    for (const kid of kids) if (kid?.type === 'Button' && !kid.props?.plain) chips.set(String(kid.props.label), node.props?.minWidth)
    if (node.type === 'Box' && node.props?.borderStyle === 'round') frames.push(String(node.props.borderColor))
    if (node.type === 'Text' && !isInButton) {
      const text = kids.filter(kid => typeof kid === 'string').join('')
      if (/ {2}/.test(text)) spaced.push(text)
    }
    for (const kid of kids) walk(kid, isInButton || node.type === 'Button')
  }
  walk(tree, false)
  // The meters of the session: their chips stand in boxes of one width, wide enough for the chrome, so the bars start
  // at one column.
  const meters = ['Context', '5 hours', '7 days'].map(name => chips.get(name))
  expect([new Set(meters).size, typeof meters[0] === 'number' && (meters[0] as number) >= 'Context'.length + 4]).toEqual([1, true])
  // Runs of spaces are Boxes of their cells, never text a proportional face would narrow.
  expect(spaced).toEqual([])
  // Each section's frame in the colour of its heading.
  expect([frames.length >= 5, new Set(frames).size >= 3]).toEqual([true, true])
})

test('a named row gives up the cells of its button chrome: spaces first, then its end, and its name only before a clock', () => {
  const text = (row: Row) => row.map(p => (isLive(p) ? `[${p.live}]` : p.text))
  const named = [piece('Context  ', 'a'), piece('■■■■', 'b'), piece(' 305k / 400k', 'c')]
  expect(text(shortenRow(named, 4, 0))).toEqual(['Context', '■■■■', ' 305k / 4…'])
  expect(text(shortenRow([piece('RAM  ', 'a'), piece('45%   ', 'b')], 4, 0))).toEqual(['RAM', '45% '])
  const clock = { live: 'clock' as const, key: 'c', width: 7, props: {}, still: [piece('   1:35', 'c')] }
  expect(text(shortenRow([piece('● ', 'a'), piece('Read the docs', 'b'), piece(' ', 'c'), clock], 4, 1))).toEqual(['● ', 'Read the…', ' ', '[clock]'])
})

// ---------------------------------------------------------------- waits, limits over time, parts, cache, share, switches

const saidAll = (rows: (Row | string)[]) => rows.map(line => (typeof line === 'string' ? line : plain(line))).join('\n')
const detailsOf = (item: Item | null | undefined) => saidAll(item?.more?.() ?? [])

test('a wait on the person turns the heading yellow at once, and adds no alert: the heading, the sound and the notification say it', () => {
  const waiting = (ms: number) => deckOf({ ...DECK, main: { ...(DECK.main as object), waiting: { on: 'permission prompt', since: NOW - ms } } } as never)
  const heading = plain(working(waiting(3000), NOW, 100))
  const alertKeys = (ms: number) => alertItems(waiting(ms), null, [], NOW, 100).map(item => item.key)
  expect([
    /waits for you/.test(heading),
    /permission/.test(heading),
    /working/.test(heading),
    working(waiting(3000), NOW, 100).some(piece => !isLive(piece) && piece.color === COLORS.warn),
    alertKeys(3000).includes('alert-waiting'),
    alertKeys(60_000).includes('alert-waiting'),
  ]).toEqual([true, true, false, true, false, false])
})

test("a limit's recent pace tells a burst after a quiet hour that the average over the window misses", () => {
  const quietThenBusy = [{ at: NOW - 60 * MIN, pct: 10 }, { at: NOW - 20 * MIN, pct: 12 }, { at: NOW - MIN, pct: 40 }]
  const resetsAt = NOW + 3 * 60 * MIN
  expect([
    recentRate(quietThenBusy, NOW)?.minutes,
    saidAll(recentFact(quietThenBusy, 40, resetsAt, NOW)),
    saidAll(recentFact([{ at: NOW - 40 * MIN, pct: 40 }], 40, resetsAt, NOW)),
    recentRate([{ at: NOW - 2 * MIN, pct: 5 }], NOW),
    saidAll(recentFact(quietThenBusy, 40, NOW - MIN, NOW)),
  ]).toEqual([30, expect.stringMatching(/^Last 30 min +at that pace it runs out at /), expect.stringMatching(/nothing used/), null, ''])
})

test('limits read long ago say as of when, the spend limit of a gateway is a row of its own, both with details', () => {
  const usage = DECK.usage as Record<string, unknown>
  const limits = [...(usage.limits as object[]), { kind: 'spend_limit', pct: 64, resetsAt: NOW + 20 * 1440 * MIN }]
  const deck = (limitsAt: number) => deckOf({ ...DECK, usage: { ...usage, limits, limitsAt } } as never)
  const rows = (limitsAt: number) => sessionRows(deck(limitsAt), null, NOW, gridOf(120)).left
  const five = (limitsAt: number) => rows(limitsAt).find(item => item.key === 'claude-5 hours')
  const spend = rows(NOW).find(item => item.key === 'claude-Spend')
  expect([
    plain(five(NOW - 40 * MIN)!.row).includes(`as of`),
    plain(five(NOW - MIN)!.row).includes('as of'),
    detailsOf(five(NOW - 40 * MIN)).includes('other sessions may have used more'),
    plain(spend!.row).includes('64%'),
    detailsOf(spend).includes('not a bill'),
    detailsOf(spend).includes('At this pace'),
  ]).toEqual([true, false, true, true, true, false])
})

test('the details of the context name what fills it, estimated, the biggest first and the rest summed', () => {
  const parts = [
    { id: 'messages', name: 'Messages', tokens: 200_000 },
    { id: 'system_tools', name: 'System tools', tokens: 40_000 },
    { id: 'mcp_tools', name: 'MCP tools', tokens: 30_000 },
    { id: 'memory_files', name: 'Memory files', tokens: 20_000 },
    { id: 'skills', name: 'Skills', tokens: 6000 },
    { id: 'system_prompt', name: 'System prompt', tokens: 2000 },
  ]
  const deck = deckOf({ ...DECK, usage: { ...(DECK.usage as object), parts } } as never)
  const text = detailsOf(contextItem(deck, gridOf(120)))
  expect([
    text.includes('What fills it, estimated:'),
    /Messages +200k {2}50%/.test(text),
    /The rest +2k/.test(text),
    text.indexOf('Messages') < text.indexOf('System tools'),
    detailsOf(contextItem(deckOf(DECK as never), gridOf(120))).includes('What fills it'),
  ]).toEqual([true, true, true, true, false])
})

test("the cost's details say how much of the input the cache served and whether it is warm; an agent's say its share", () => {
  const deck = deckOf({
    ...DECK,
    main: { ...(DECK.main as object), input: { read: 900, written: 50, fresh: 50 } },
    receipt: { durationMs: 1000, agents: 0, edits: 0, errors: 0, costDelta: null, reason: 'answer', input: { read: 10, written: 0, fresh: 90 } },
    usage: { ...(DECK.usage as object), cache: { warmUntil: NOW + 4 * MIN, ttl: '5m', missedFor: ['ttl_expired_5m'] } },
  } as never)
  const cost = sessionRows(deck, null, NOW, gridOf(120)).left.find(item => item.key === 'cost')
  const card = jobOfCard(agent('a', 'Keeper A', { sent: 250 }) as never, 1000)
  expect([
    detailsOf(cost).includes('90% this session, 10% last turn of the input'),
    detailsOf(cost).includes('Cache warm'),
    detailsOf(cost).includes('ttl expired 5m'),
    saidAll(card.more()).includes("25% of the session's input tokens"),
    saidAll(jobOfCard(agent('a', 'Keeper A') as never, 0).more()).includes('Share'),
  ]).toEqual([true, true, true, true, false])
})

test("the cost says that it is Claude's and an estimate; the tokens stand by tool and by model, with their sum", () => {
  const spent = [{ model: 'claude-haiku-5-5', sent: 1000, cached: 0, out: 500 }, { model: 'claude-opus-5-5', sent: 9000, cached: 9000, out: 1500 }]
  const deck = deckOf({ ...DECK, main: { ...(DECK.main as object), spent, since: NOW } } as never)
  const outside = {
    codex: [{ model: 'gpt-6.1-sol', sent: 40_000, cached: 20_000, out: 2000 }],
    gemini: [{ model: 'gemini-helium-high', sent: 50_000, cached: 0, out: 800 }, { model: 'claude-sonnet-5-5', sent: 0, cached: 0, out: 0 }],
  }
  const linesOf = (snap: unknown) => {
    const cost = sessionRows(deck, snap as never, NOW, gridOf(120)).left.find(item => item.key === 'cost')
    return (cost?.more?.() ?? []).map(line => saidAll([line]).replace(/\s+/g, ' ').trim())
  }
  const all = linesOf(reading(25, { spent: outside }))
  const from = all.indexOf(`Tokens since ${hhmm(NOW)}:`)
  expect(all[0]).toBe('This session ≈$12.30, an estimate, Claude with its agents')
  expect(all.slice(from + 1, from + 7)).toEqual([
    'Claude 10k in, 2k out, 90% cached',
    '· Opus 5.5 9k in, 2k out, 100% cached',
    '· Haiku 5.5 1k in, 500 out, 0% cached',
    'Codex 40k in, 2k out, 50% cached · gpt-6.1-sol',
    'Gemini 50k in, 800 out, 0% cached · gemini-helium-high',
    'Together 100k in, 5k out, 29% cached',
  ])
  expect(linesOf(null).includes('Together')).toBe(false)
  expect(linesOf(null).filter(line => /Codex|Gemini|Together/.test(line))).toEqual([])
})

test('the frame has a switch for notifications and one for sound; a press flips one and the frame says it is off', async ($, on) => {
  const mine = seat(on, DECK, reading(25))
  let ui = await $.ui.mount(pane(83))
  await expectAll(ui, [/^⊙ notify$/, /^♪ sound$/])
  await ui.press({ key: 'switch-sound' })
  await ui.unmount()
  ui = await $.ui.mount(pane(83))
  await expectAll(ui, [/^⊙ notify$/, /^⊗ sound off$/])
  expect((mine.switches as { value: unknown }).value).toEqual({ notifications: true, sound: false })
  await ui.unmount()
})

test('with notify off the frame has no switches', { options: { notify: 'off' } }, async ($, on) => {
  seat(on, DECK, reading(25))
  const ui = await $.ui.mount(pane(83))
  await expectAll(ui, [/notify/, /sound/], false)
  await ui.unmount()
})

// ---------------------------------------------------------------- the strip above the prompt, the heading at rest, the wait alert

test('above the prompt the strip holds the context, both limits and git, and counts the running work it cannot hold', async ($, on) => {
  const many = Array.from({ length: 9 }, (_, i) => agent(`m${i}`, `Agent number ${i}`))
  seat(on, { ...DECK, agents: many }, reading(25))
  const ui = await $.ui.mount(pane(80, 'inline'))
  await expectAll(ui, [/Context/, /5 hours/, /7 days/, /Git/, /more running/])
  await expectAll(ui, [/Commit/, /RAM/], false)
  await ui.unmount()
})

test("above the prompt a high limit of another tool has a row too; one that is low has none, and a red one is an alert", async ($, on) => {
  const mine = seat(on, DECK, null)
  for (const [pct, isRow] of [[40, false], [80, true], [95, false]] as const) {
    mine.snap = { shape: 'snap-5', value: reading(25, { codex: { ...CODEX, limits: [{ pct, resetsAt: NOW + 60 * MIN, minutes: 10_080, at: NOW }] } }) }
    for (const columns of [40, 80]) {
      const ui = await $.ui.mount(pane(columns, 'inline'))
      const key = (await ui.findAll({ type: 'Button' })).map((button: any) => button.key as string).filter(name => /codex/i.test(name) && !/job/.test(name))
      expect([columns, pct, key.includes('codex-10080'), key.some(name => name.startsWith('alert-'))]).toEqual([columns, pct, isRow, pct >= 90])
      await ui.unmount()
    }
  }
})

test('above the prompt running work that fits is not counted as more', async ($, on) => {
  seat(on, DECK, reading(25))
  const ui = await $.ui.mount(pane(80, 'inline'))
  await expectAll(ui, [/more running/], false)
  await ui.unmount()
})

test('at rest the heading says how many agents still run', () => {
  const rest = plain(working(deckOf(AT_REST as never), NOW, 100))
  const still = plain(working(deckOf({ ...AT_REST, agents: [] } as never), NOW, 100))
  expect([/1 agent running/.test(rest), /running/.test(still)]).toEqual([true, false])
})

// ---------------------------------------------------------------- cells, not characters

test('text is measured in terminal cells: a Chinese character takes two, a combining mark none, the rest one', () => {
  expect([
    widthOf('Context'),
    widthOf('上下文'),
    widthOf('Контекст'),
    widthOf('e\u0301'),
    widthOf('◆ ─╮'),
    padTo('上下', 6),
    padLeft('上', 3),
    cut('上下文窗口', 5),
    cut('上下文窗口', 6),
    lengthOf([piece('5 小时', 'x'), piece(' 31%', 'x')]),
    wrap('上下文窗口已用百分之七十五', 8).every(line => widthOf(line) <= 8),
  ]).toEqual([7, 6, 8, 1, 4, '上下  ', ' 上', '上下…', '上下…', 10, true])
})

test('an emoji is measured as a terminal draws it, as one picture of two cells, and is never cut in two', () => {
  expect([
    widthOf('🚀'),
    widthOf('🫠'),
    widthOf('〈'),
    widthOf('👩\u200d💻'),
    widthOf('👍🏽'),
    widthOf('❤\ufe0f'),
    widthOf('🇺🇦'),
    widthOf('❤'),
    widthOf('● ✓ × ◆ ▪ ⚑ ⧖ ⊞ ◕ ↑ ⊙'),
    cut('a👩\u200d💻b', 3),
    cut('🇺🇦🇺🇦', 3),
    cut('abc', 0),
    cut('abc', -1),
  ]).toEqual([2, 2, 2, 2, 2, 2, 2, 1, 21, 'a…', '🇺🇦…', '', ''])
})

test('a long text in Chinese wraps in one pass: fast, at most 8 lines, the last ending in …', () => {
  const long = '上下文窗口已用百分之七十五'.repeat(4000)
  const started = Date.now()
  const lines = wrap(long, 20)
  const took = Date.now() - started
  expect([lines.length, lines.every(line => widthOf(line) <= 20), lines[7]!.endsWith('…'), took < 200]).toEqual([8, true, true, true])
  expect(wrap('上下文窗口 ok', 4)).toEqual(['上下', '文窗', '口', 'ok'])
  expect(wrap('', 10)).toEqual([''])
})

const logLine = (seconds: number, text: string, over = {}) => ({ at: NOW - 120_000 + seconds * 1000, who: 'main', text, kind: 'info', agentId: null, ...over })

test('a log row under one of the same minute and writer leaves both blank; a change brings them back', () => {
  const long = 'and then every other folder of the project, one after the other'
  const lines = [logLine(0, `Read a.ts ${long}`), logLine(5, `Edit a.ts ${long}`), logLine(6, 'denied by rule · Bash', { who: 'gate' })] as never[]
  const texts = logItems(lines, 80).map(item => plain(item.row))
  expect([/main/.test(texts[0]!), /main|\d\d:\d\d/.test(texts[1]!), /Edit a\.ts/.test(texts[1]!), /gate/.test(texts[2]!)]).toEqual([true, false, true, true])
})

test("one writer's small steps of one minute share a row while they fit it; what was said, failed or came later does not", () => {
  const textsOf = (lines: object[], width = 90) => logItems(lines as never[], width).map(({ face }) => (face?.kind === 'log' ? face.text : ''))
  const steps = [logLine(0, 'Read a.ts'), logLine(1, 'Read b.ts'), logLine(2, 'Bash npm test'), logLine(3, 'Bash npm test'), logLine(4, 'Bash npm run lint')]
  expect(textsOf(steps)).toEqual(['Read a.ts, b.ts · Bash npm test ×2 · Bash npm run lint'])
  expect(textsOf(steps, 50).length).toBeGreaterThan(1)
  expect(textsOf([steps[0]!, logLine(1, 'Bash failed', { kind: 'error' }), logLine(2, 'Edit c.ts'), logLine(3, 'go on', { who: 'you' }), logLine(65, 'Edit d.ts')]).length).toBe(5)
})

test('the first log row in sight names its time and writer, though it repeats the row above, which is out of sight', () => {
  const at = NOW - 120_000
  const lines = [
    { at, who: 'main', text: 'Read a.ts', kind: 'info', agentId: null },
    { at: at + 5_000, who: 'main', text: 'Edit a.ts', kind: 'info', agentId: null },
    { at: at + 6_000, who: 'main', text: 'Bash npm test', kind: 'info', agentId: null },
  ] as never[]
  const texts = (count: number) => lastLogRows(logItems(lines, 80), count).map(item => plain(item.row))
  const two = texts(2)
  const all = texts(3)
  expect([/\d\d:\d\d/.test(two[0]!), /main/.test(two[0]!), /main/.test(two[1]!), /main/.test(all[1]!), /main/.test(all[0]!)]).toEqual([
    true,
    true,
    false,
    false,
    true,
  ])
})

test('the used part of a bar brightens to its own colour at its end; a warning is even; the free part has one colour', () => {
  const linesOf = (percent: number, ink: string) => {
    const cells = cellsOf(percent, 20, ink)
    const free = mix(COLORS.card, COLORS.track, 0.5)
    const isFree = (cell: { color: string }) => cell.color === free
    return { used: cells.filter(cell => !isFree(cell)).map(cell => cell.color), free: cells.filter(isFree).map(cell => cell.color) }
  }
  for (const percent of [25, 31, 49, 51, 70]) {
    const { used, free } = linesOf(percent, COLORS.computer)
    expect([percent, used.length > 1, new Set(used).size === used.length, used[used.length - 1]]).toEqual([percent, true, true, COLORS.computer])
    expect([percent, free.length]).toEqual([percent, 1])
  }
  expect([linesOf(80, COLORS.warn).used, linesOf(95, COLORS.bad).used]).toEqual([[COLORS.warn], [COLORS.bad]])
  expect(linesOf(4, COLORS.computer).used).toEqual([COLORS.computer])
})

test('every area of the catalogue is translated: no language borrows a word of the English one', () => {
  const leaves = (value: unknown, path: string): [string, unknown][] =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.entries(value).flatMap(([key, inner]) => leaves(inner, `${path}.${key}`))
      : [[path, value]]
  const english = new Map(leaves(en, ''))
  const borrowed = (catalogue: unknown) =>
    leaves(catalogue, '').filter(([path, value]) => value === english.get(path) && typeof value !== 'string').map(([path]) => path)
  // A function shared with English is a word left in English; a string may be the same on purpose (Git, %, ×).
  expect([borrowed(uk), borrowed(zhHans), Object.keys(uk).length, Object.keys(zhHans).length]).toEqual([[], [], Object.keys(en).length, Object.keys(en).length])
})

test('the details of Cost list the turns before the last, newest first, each by the time it ended', async ($, on) => {
  const past = (minutesAgo: number, durationMs: number, edits: number, costDelta: number | null) => ({
    endedAt: NOW - minutesAgo * MIN,
    durationMs,
    edits,
    errors: 0,
    costDelta,
    reason: 'answer',
  })
  const turns = [past(40, 30_000, 1, null), past(30, 90_000, 2, 0.4), past(20, 120_000, 3, 0.25), past(1, 60_000, 5, 0.84)]
  const receipt = { durationMs: 60_000, agents: 0, edits: 5, errors: 0, costDelta: 0.84, reason: 'answer', input: { read: 0, written: 0, fresh: 0 } }
  seat(on, { ...DECK, receipt, turns }, reading(25))
  let ui = await $.ui.mount(pane(100))
  await ui.press({ key: 'cost' })
  await ui.unmount()
  ui = await $.ui.mount(pane(100))
  const time = (minutesAgo: number) => hhmm(NOW - minutesAgo * MIN)
  // Details come out of moving parts, one for each row: the place of the first one that holds the text.
  const placeOf = async (text: string) => {
    for (let i = 0; i < 16; i += 1) {
      const found = await ui.find({ type: 'Text', text: new RegExp(text), in: `more-cost-${i}` }).catch(() => undefined)
      if (found !== undefined) return i
    }
    return -1
  }
  const [last, before, older, oldest, again] = [await placeOf('Last turn'), await placeOf(time(20)), await placeOf(time(30)), await placeOf(time(40)), await placeOf(time(1))]
  // The last turn under its own name, then the one before it and the one before that; the last is not listed twice.
  expect([last >= 0, before > last, older > before, oldest > older, again]).toEqual([true, true, true, true, -1])
  await ui.unmount()
})


/** The light of the cards, told from the running agents' dots, which pulse, by the outline it goes round. */
const isLight = (source: string) => /animation:/.test(source) && source.includes('pathLength')
/** The sources of the pictures that move. */
const movingPictures = async (ui: any) =>
  (await ui.findAll({ type: 'Svg' })).map((svg: any) => String(svg.props?.source)).filter((source: string) => /animation:/.test(source))

test('on the desktop app each button that holds a Box holds exactly one, or before 2.1.352 text alone, said once in the log', async ($, on) => {
  const logs: string[] = []
  on('ui.log', (_: any, e: any) => (logs.push(String(e.text)), { value: undefined }))
  seat(on, DECK, reading(25))
  for (const columns of [24, 52, 83, 150]) {
    const ui = await $.ui.mount({ ...pane(columns), surface: 'desktop' })
    expect([columns, await has(ui, /could not draw/), await has(ui, /Context/)]).toEqual([columns, false, true])
    const buttons = await ui.findAll({ type: 'Button' })
    const boxes = buttons.map((button: any) => (button.children ?? []).filter((child: any) => child?.type === 'Box').length)
    const isText = logs.some(line => /only the name of a row is its button/.test(line))
    expect([columns, buttons.length > 0, boxes.some((count: number) => count > 1), boxes.includes(1)]).toEqual([columns, true, false, !isText])
    await ui.unmount()
  }
  expect(logs.filter(line => /only the name of a row is its button/.test(line)).length <= 1).toBe(true)
})

test('on the desktop app the light is a picture that moves only while Claude works', async ($, on) => {
  const deck: Record<string, unknown> = { ...DECK }
  seat(on, deck, reading(25))
  const count = async () => {
    const ui = await $.ui.mount({ ...pane(83), surface: 'desktop' })
    const found = (await movingPictures(ui)).filter(isLight).length
    await ui.unmount()
    return found
  }
  expect(await count()).toBe(1)
  Object.assign(deck, AT_REST)
  expect(await count()).toBe(0)
})

test('on the desktop app the light goes on when the moving part of the frame has faulted, and rests with motion off', async () => {
  const engine = { clock: { now: async () => NOW }, state: { get: async ({ key }: { key: string }) => ({ value: key === 'open' ? { shape: 'open-2', value: { row: null } } : DECK[key], version: 1 }) } }
  const elements = { Box: 'Box', Text: 'Text', Svg: 'Svg', Button: 'Button', Client: 'Client' }
  const svgs = (node: any): string[] => (!node || typeof node !== 'object' ? [] : [...(node.type === 'Svg' ? [String(node.props?.source)] : []), ...(node.children ?? []).flat(9).flatMap(svgs)])
  const lights = async (isStill: boolean) => {
    const env = { isStill, faulted: new Set(['desktop:wave.tsx', BOXED_BUTTONS]), press: () => undefined }
    return svgs(await paint(engine as any, { ...pane(83), surface: 'desktop' }, elements as any, env as any)).filter(isLight).length
  }
  expect([await lights(false), await lights(true)]).toEqual([1, 0])
})

test('on the desktop app a widget is drawn still, at any of its heights', async ($, on) => {
  seat(on, DECK, reading(25))
  for (const bodyRows of [3, 5, 8]) {
    const base = pane(64)
    const ui = await $.ui.mount({ ...base, surface: 'desktop', props: { ...base.props, placement: 'widget', scroll: { offset: 0, bodyRows } } })
    expect([bodyRows, await has(ui, /could not draw/), (await ui.findAll({ type: 'Client' })).length, (await movingPictures(ui)).length]).toEqual([bodyRows, false, 0, 0])
    await ui.unmount()
  }
})

test('on the desktop app a press on a row unfolds it and the next one folds it', async ($, on) => {
  const mine = seat(on, DECK, reading(25))
  for (const row of ['context', null]) {
    const ui = await $.ui.mount({ ...pane(83), surface: 'desktop' })
    await ui.press({ key: 'context' })
    expect((mine.open as any).value).toEqual({ row })
    await ui.unmount()
  }
})
