import { expect, test } from 'claude-code/testing'

import { shortPaths, pxOf } from '../hooks/cards/kit'
import { barPicture, iconPicture, isAhead, lanePicture, lightPicture, ringPicture } from '../hooks/cards/pictures'
import { COLORS } from '../hooks/look'
import { paint } from '../hooks/pane'
import { took } from '../hooks/row'
import { en } from '../hooks/text/en'
import { uk } from '../hooks/text/uk'
import { zhHans } from '../hooks/text/zh-Hans'

const GB = 1024 ** 3
const MIN = 60_000
const NOW = 1_797_000_000_000

const agent = (id: string, description: string, over = {}) => ({
  id, type: 'general-purpose', model: 'claude-opus-5-5', description, status: 'running', spawnedAt: NOW - 3 * MIN, endedAt: null, ctx: 84_000, out: 1, steps: 12,
  lastStop: null, tools: [{ tool: 'Read', text: 'Read → src/lamp.py', isError: false }], answer: '', ...over,
})
const MAIN = { model: 'claude-opus-5-5', effort: 'high', steps: 214, isRunning: true }
const DECK: Record<string, unknown> = {
  main: MAIN,
  usage: {
    tokens: 298_000, window: 1_000_000, compactWindow: 400_000, costUsd: 12.3, compactions: 2,
    limits: [
      { kind: 'five_hour', pct: 31, resetsAt: NOW + 150 * MIN }, { kind: 'seven_day', pct: 88, resetsAt: NOW + 2 * 1440 * MIN },
      { kind: 'spend_limit', pct: 64, resetsAt: NOW + 20 * 1440 * MIN },
    ],
  },
  gate: {
    recent: [{ verdict: 'rule', detail: 'Read → a' }, { verdict: 'deny', detail: 'Bash → rm -rf /' }],
    totals: { file: { rule: 10, ask: 0, cleared: 2, deny: 0 }, shell: { rule: 200, ask: 0, cleared: 0, deny: 1 } },
  },
  agents: [
    agent('a', 'Keeper A: every price of every currency is rounded once'), agent('b', 'Read the docs', { status: 'done', endedAt: NOW - MIN }),
    agent('c', 'Migration tests', { status: 'failed', endedAt: NOW - MIN }),
  ],
  loops: [],
  turn: { startedAt: NOW - 4 * MIN, edits: 6, errors: 2 },
  receipt: null,
  architect: { consults: [{ id: 'x', at: NOW, endAt: NOW, moment: 'before a plan', via: 'advisor' }], lastAdvice: 'Round at the end of the sum' },
  log: [
    { at: NOW - 2 * MIN, who: 'main', text: 'Edit src/cart/price.ts', agentId: null, kind: 'info' },
    { at: NOW - MIN, who: 'gate', text: 'denied by rule · Bash rm -rf build and then every other folder of the project, one after the other', agentId: null, kind: 'error' },
  ],
}
const FRESH: Record<string, unknown> = { main: { model: 'claude-opus-5-5', steps: 0, isRunning: false }, agents: [], log: [], loops: [] }
const TESTS = { name: 'EditMode', passed: 4377, failed: 1, skipped: 3, seconds: 169.6, at: NOW - 60 * MIN, names: ['Prices_never_negative'] }
const run = (id: string, title: string, over = {}) => ({
  id, parent: null, title, status: 'running', startedAt: NOW - 2 * MIN, endedAt: null, ctx: 74_000, model: 'gpt-6.1-sol', effort: 'high', cwd: 'C:\\code\\shop', answer: '',
  window: 475_000, sent: 400_000, cached: 344_000, out: 5_600, tools: [{ tool: 'Shell', text: 'Shell → npm test', isError: true }], ...over,
})
const SNAP = {
  ram: [19 * GB, 32 * GB], commit: [74 * GB, 80 * GB], cpu: 55, threads: 32,
  gpu: { pct: 12, temp: 51, watts: 28, vram: [7.5 * GB, 8 * GB] },
  disks: [{ letter: 'C', free: 12 * GB, total: 700 * GB }],
  top: [{ name: 'Blender', count: 3, bytes: 7 * GB }],
  place: {
    root: 'C:\\code\\shop', folder: 'shop', branch: 'feature/harbour-lights', lastCommit: 'Lamp room', changed: 24, new: 0, files: ['src/lamp.py'], ahead: 2, behind: 0,
    upstream: 'origin/feature', toPush: ['Fix tide table'],
  },
  unity: { state: 'ready', detail: '', scene: 'Game', isDirty: true, version: '6000.6.0f1', errors: 0, firstError: '', test: TESTS },
  codex: {
    model: 'gpt-6.1-sol', effort: 'high',
    limits: [{ pct: 22, resetsAt: NOW + 60 * MIN, minutes: 300 }, { pct: 26, resetsAt: NOW + 4 * 1440 * MIN, minutes: 10_080 }],
    runs: [run('c2', 'Euler: tide table check', { parent: 'c1', status: 'done', endedAt: NOW - MIN }), run('c1', 'harbour-review-1')],
  },
  gemini: {
    limits: [{ pct: 12, resetsAt: NOW + 90 * 3_600_000, minutes: 10_080, at: NOW }],
    runs: [run('g1', 'Check the lamp colours', { model: 'gemini-helium-high', effort: '', window: 0 })],
  },
  trend: { n: 100, cpu: Array.from({ length: 100 }, (_, i) => 40 + (i % 20)), gpu: Array(100).fill(12), context: [], log: undefined },
  error: null,
}
const CALM = { ...SNAP, commit: [40 * GB, 80 * GB], gpu: { ...SNAP.gpu, vram: [2 * GB, 8 * GB] }, disks: [], unity: null }

type Node = { type: string; props: Record<string, any>; children?: unknown[] }
type Placement = 'dock' | 'inline' | 'widget'

const pane = (bodyColumns: number, placement: Placement = 'dock', bodyRows = 50, requestId = 'wavedeck') =>
  ({
    plugin: 'wavedeck', component: 'Pane', requestId, surface: 'desktop',
    props: { title: 'Wavedeck', isFocused: false, bodyColumns, placement, scroll: { offset: 0, bodyRows }, view: {} },
  }) as any

/** The stored state behind the pane. `time.now` may be moved between two draws; a request of another name is drawn by `other`. */
const seat = (on: any, deck: Record<string, unknown>, snap: unknown, other?: (elements: any, e: any, mine: Record<string, unknown>) => unknown) => {
  const time = { now: NOW }
  const mine: Record<string, unknown> = { ...deck, snap: { shape: 'snap-5', value: snap }, open: { shape: 'open-2', value: { row: null } }, dotnet: { shape: 'dotnet-1', value: null } }
  on('clock.now', () => ({ value: time.now }))
  on('state.get', (_: any, e: any) => ({ value: { value: mine[e.key], version: 1 } }))
  on('state.set', (_: any, e: any) => {
    mine[e.key] = e.value
    return { value: { isSet: true, version: 2 } }
  })
  on('ui.render', ($: any, e: any) => {
    const elements = $.ui.resolve(e)
    return other ? other(elements, e, mine) : <elements.Text>engine</elements.Text>
  })
  return { time, mine }
}

const isNode = (n: unknown): n is Node => typeof n === 'object' && n !== null && typeof (n as Node).type === 'string'
const all = (root: unknown): Node[] => (isNode(root) ? [{ ...root, props: root.props ?? {} }, ...(root.children ?? []).flatMap(all)] : [])
const under = (node: Node) => (node.children ?? []).flatMap(all)
const wordsOf = (n: unknown): string => (typeof n === 'string' || typeof n === 'number' ? String(n) : isNode(n) ? (n.children ?? []).map(wordsOf).join('') : '')
const drawn = async ($: any, at: any) => {
  const ui = await $.ui.mount(at)
  const root = await ui.drawn()
  await ui.unmount()
  return all(root)
}
const pressed = async ($: any, at: any, key: string) => {
  const ui = await $.ui.mount(at)
  await ui.press({ key })
  await ui.unmount()
  return drawn($, at)
}
const ofType = (nodes: Node[], type: string) => nodes.filter(node => node.type === type)
const keyed = (nodes: Node[], prefix: string) => nodes.map(node => String(node.props.key ?? '')).filter(key => key.startsWith(prefix))
const saying = (nodes: Node[]) => wordsOf(nodes[0])
/** The one picture that runs round a card. */
const lights = (nodes: Node[]) => ofType(nodes, 'Svg').filter(node => /@keyframes r0/.test(node.props.source))
const isAbsolute = (node: Node) => node.props.position === 'absolute'

// ---------------------------------------------------------------- it draws

const WIDTHS = [24, 40, 52, 83, 150]
const LANGUAGES = [['en', en], ['uk', uk], ['zh-Hans', zhHans]] as const

for (const [language, words] of LANGUAGES) {
  test(`the cards draw at every width with full data and with none, in ${language}`, { options: { language } } as any, async ($: any, on: any) => {
    const { mine } = seat(on, DECK, SNAP)
    const failure = words.commands.couldNotDraw('').slice(0, 12)
    for (const width of WIDTHS) {
      const nodes = await drawn($, pane(width))
      expect([width, keyed(nodes, 'card-').sort()]).toEqual([width, ['agents', 'alerts', 'computer', 'log', 'session', 'unity'].map(name => `card-${name}`)])
      expect(saying(nodes)).toContain(words.sections.computer)
      expect(saying(nodes)).not.toContain(failure)
      expect(/undefined|NaN|\[object/.test(JSON.stringify(nodes[0]))).toBe(false)
    }
    Object.assign(mine, { usage: undefined, gate: undefined, turn: undefined, architect: undefined, ...FRESH, snap: { shape: 'snap-5', value: null } })
    for (const width of WIDTHS) {
      const nodes = await drawn($, pane(width))
      expect([width, keyed(nodes, 'card-').sort()]).toEqual([width, ['card-computer', 'card-log', 'card-session']])
      for (const line of [words.cards.noReading, words.sections.readingComputer, words.cards.nothingYet]) expect(saying(nodes)).toContain(line)
      expect(/undefined|NaN|\[object/.test(JSON.stringify(nodes[0]))).toBe(false)
    }
  })
}

test('numbers are never cut: no text with a digit of a gauge, a clock or a cost asks for an ellipsis', async ($: any, on: any) => {
  seat(on, DECK, SNAP)
  for (const width of WIDTHS) {
    const texts = ofType(await drawn($, pane(width)), 'Text').filter(node => /^(\d+%|\$[\d.]+|(\d+:)+\d\d)$/.test(wordsOf(node)) && node.props.wrap !== undefined)
    expect(texts.length).toBeGreaterThan(5)
    expect(texts.filter(node => node.props.wrap !== 'clip').map(wordsOf)).toEqual([])
  }
})

test('from 125 columns two columns of cards stand side by side, the session first in one and the agents in the other', async ($: any, on: any) => {
  seat(on, DECK, SNAP)
  const order = async (width: number) => {
    const nodes = await drawn($, pane(width))
    return nodes.filter(node => /^column-/.test(String(node.props.key))).map(column => keyed(under(column), 'card-').map(key => key.slice(5)))
  }
  expect(await order(124)).toEqual([])
  expect(await order(125)).toEqual([['session', 'unity', 'computer'], ['agents', 'log']])
})

// ---------------------------------------------------------------- buttons

/** Whether this Claude Code takes a Box inside a Button: asked of it, not told by its version. */
const takesBoxes = async ($: any) => {
  const nodes = await drawn($, pane(52, 'dock', 50, 'probe'))
  return ofType(nodes, 'Button').length > 0
}
const probe = ({ Box, Button, Text }: any) => {
  try {
    return (
      <Button key="b" plain label="b" onPress={() => undefined}>
        <Box>
          <Text>b</Text>
        </Box>
      </Button>
    )
  } catch {
    return <Text>refused</Text>
  }
}

test('a button of a card holds exactly one Box, with nothing the app refuses in it', async ($: any, on: any) => {
  seat(on, DECK, SNAP, probe)
  const isBoxed = await takesBoxes($)
  for (const width of WIDTHS) {
    const buttons = ofType(await drawn($, pane(width)), 'Button')
    expect(buttons.length).toBeGreaterThan(15)
    for (const button of buttons) {
      const kinds = (button.children ?? []).filter(isNode).map(child => child.type)
      expect([button.props.key, kinds]).toEqual([button.props.key, [isBoxed ? 'Box' : 'Text']])
      const inner = under(button)
      expect([button.props.key, inner.filter(node => !['Box', 'Text', 'Svg'].includes(node.type)).map(node => node.type)]).toEqual([button.props.key, []])
      expect([button.props.key, inner.filter(isAbsolute).length]).toEqual([button.props.key, 0])
      expect(typeof button.props.label === 'string' && button.props.label.length > 0).toBe(true)
    }
    expect(new Set(buttons.map(button => button.props.key)).size).toBe(buttons.length)
  }
})

/** The engine a request of the test's own is painted with: the kit lets a test's hook make no calls. */
const engineOf = (mine: Record<string, unknown>) => ({
  clock: { now: async () => NOW },
  state: { get: async (e: { key: string }) => ({ value: mine[e.key], version: 1 }) },
})

test('where a Button takes no Box the name alone is the button, and every row still opens', async ($: any, on: any) => {
  const presses: string[] = []
  // The kit cannot raise the fault, so the pane is painted as after it.
  const env = {
    isStill: true, faulted: new Set(['desktop:boxed-buttons']), icons: 'unicode', advisorLabel: 'advisor', press: (id: string) => presses.push(id), flip: (name: string) => presses.push(name), isNotifying: true,
  }
  const painted: any[] = []
  seat(on, DECK, SNAP, async (elements, e, mine) => {
    const tree = await (paint as any)(engineOf(mine), { ...e, requestId: 'wavedeck' }, elements, env)
    painted.push(tree)
    return tree
  })
  const at = pane(83, 'dock', 50, 'faulted')
  const buttons = ofType(await drawn($, at), 'Button')
  const keys = buttons.map(button => String(button.props.key))
  expect(buttons.filter(button => under(button).some(node => node.type !== 'Text')).map(button => button.props.key)).toEqual([])
  expect(buttons.filter(button => wordsOf(button) === '').map(button => button.props.key)).toEqual([])
  // The same rows as where the whole row is the button.
  expect(keys.sort()).toEqual(ofType(await drawn($, pane(83)), 'Button').map(button => String(button.props.key)).sort())
  // A press on what the test drew goes to no plugin, so the buttons are pressed where they were made.
  const made = all(painted[0]) as (Node & { onPress?: () => void })[]
  const buttonsMade = ofType(made, 'Button') as typeof made
  expect(buttonsMade.length).toBe(buttons.length)
  for (const key of ['context', 'job-a', 'git', 'switch-sound']) buttonsMade.find(button => button.props.key === key)!.onPress!()
  expect(presses).toEqual(['context', 'job-a', 'git', 'sound'])
})

// ---------------------------------------------------------------- presses

test('a press opens the details of its row alone, right under it, and a second press closes them', async ($: any, on: any) => {
  seat(on, DECK, SNAP)
  const at = pane(83)
  const rows: [key: string, card: string, words: string][] = [
    ['context', 'session', '102k'], ['git', 'session', 'src/lamp.py'], ['cost', 'session', 'an estimate'], ['job-a', 'agents', 'general-purpose'], ['RAM', 'computer', 'Blender'],
  ]
  const before = await drawn($, at)
  expect(keyed(before, 'more-')).toEqual([])
  for (const [key, card, words] of rows) {
    const nodes = await pressed($, at, key)
    expect(keyed(nodes, 'more-')).toEqual([`more-${key}`])
    const details = nodes.find(node => node.props.key === `more-${key}`)!
    expect([key, wordsOf(details).includes(words)]).toEqual([key, true])
    expect(keyed(under(nodes.find(node => node.props.key === `card-${card}`)!), 'more-')).toEqual([`more-${key}`])
    expect(keyed(await pressed($, at, key), 'more-')).toEqual([])
  }
})

test('a long line of the log opens whole', async ($: any, on: any) => {
  seat(on, DECK, SNAP)
  const at = pane(52)
  const log = (nodes: Node[]) => nodes.find(node => node.props.key === 'card-log')!
  const keys = ofType(under(log(await drawn($, at))), 'Button').map(button => String(button.props.key))
  expect(keys.length).toBeGreaterThan(0)
  const nodes = await pressed($, at, keys[keys.length - 1]!)
  const details = under(log(nodes)).find(node => String(node.props.key).startsWith('more-'))!
  expect(wordsOf(details)).toContain('one after the other')
})

test('a switch turns off in words and not by its colour alone', async ($: any, on: any) => {
  const { mine } = seat(on, DECK, SNAP)
  const at = pane(52)
  const nodes = await drawn($, at)
  expect(keyed(nodes, 'card-').length).toBeGreaterThan(3)

  const button = (nodes: Node[]) => ofType(nodes, 'Button').find(node => node.props.key === 'switch-sound')!
  expect(button(await drawn($, at)).props.label).toBe('Sound')
  const off = button(await pressed($, at, 'switch-sound'))
  expect(off.props.label).toBe('Sound off')
  expect((mine.switches as any).value).toEqual({ notifications: true, sound: false })
  expect(button(await pressed($, at, 'switch-sound')).props.label).toBe('Sound')
})

// ---------------------------------------------------------------- the light and the clocks

test('the light runs round the session while Claude works, and only then', async ($: any, on: any) => {
  const { mine } = seat(on, DECK, SNAP)
  for (const width of WIDTHS) {
    const nodes = await drawn($, pane(width))
    expect([width, lights(nodes).length, lights(under(nodes.find(node => node.props.key === 'card-session')!)).length]).toEqual([width, 1, 1])
  }
  mine.main = { ...MAIN, waiting: { on: 'permission prompt', since: NOW - 42_000 } }
  const waiting = await drawn($, pane(83))
  expect(lights(waiting).length).toBe(0)
  expect(saying(waiting)).toContain('permission')
  mine.main = { ...MAIN, isRunning: false }
  expect(lights(await drawn($, pane(83))).length).toBe(0)
})

test('with motion off nothing moves: no light, no clock, no pulse, and the times are written', { options: { motion: 'off' } } as any, async ($: any, on: any) => {
  seat(on, DECK, SNAP)
  const nodes = await drawn($, pane(83))
  expect(ofType(nodes, 'Client').length).toBe(0)
  const sources = ofType(nodes, 'Svg').map(node => String(node.props.source))
  expect(sources.length).toBeGreaterThan(20)
  expect(sources.filter(source => /animation|@keyframes/.test(source)).length).toBe(0)
  expect(saying(nodes)).toContain(`${took(4 * MIN)}`)
  expect(saying(nodes)).toContain(`${took(3 * MIN)}`)
})

test('the running light is the same image at another time and reading, so it never starts over', async ($: any, on: any) => {
  const { time, mine } = seat(on, DECK, SNAP)
  const source = async () => lights(await drawn($, pane(83))).map(node => [node.props.source, node.props.width, node.props.height])
  const before = await source()
  time.now = NOW + 7 * MIN
  mine.snap = { shape: 'snap-5', value: CALM }
  mine.turn = { startedAt: NOW - 4 * MIN, edits: 9, errors: 3 }
  const after = await source()
  expect(before.length).toBe(1)
  expect(after).toEqual(before)
})

test('what the card says stands above its light, and the light stands still for who asks for less motion', async ($: any, on: any) => {
  seat(on, DECK, SNAP)
  const session = (await drawn($, pane(83))).find(node => node.props.key === 'card-session')!
  const [layer, body] = (session.children ?? []).flatMap(child => all(child).slice(0, 1))
  expect([isAbsolute(layer!), lights(all(layer)).length, ofType(all(layer), 'Button').length]).toEqual([true, 1, 0])
  // An empty positioned Box makes the app position the Box it stands in: a later positioned Box is drawn over an earlier one.
  const anchor = (body!.children ?? []).flatMap(child => all(child).slice(0, 1)).find(isAbsolute)
  expect([anchor?.props.width, anchor?.props.height, anchor?.children ?? []]).toEqual([0, 0, []])
  expect(ofType(all(body), 'Button').length).toBeGreaterThan(5)
  expect(lightPicture()).toMatch(/prefers-reduced-motion:reduce/)
})

test('what runs has a clock outside the buttons, in the place its row leaves free', async ($: any, on: any) => {
  seat(on, DECK, SNAP)
  const nodes = await drawn($, pane(83))
  const clocks = ofType(nodes, 'Client')
  // The state, one agent and one run of Codex.
  expect(clocks.map(node => node.props.key).sort()).toEqual(['clock-a', 'clock-c1', 'clock-g1', 'clock-state'])
  expect(ofType(nodes, 'Button').flatMap(button => ofType(under(button), 'Client')).length).toBe(0)
})

// ---------------------------------------------------------------- the small forms

const inside = (nodes: Node[]) => keyed(nodes, 'card-')

test('a widget is one still card in which nothing opens', async ($: any, on: any) => {
  seat(on, DECK, SNAP)
  for (const [width, rows] of [[24, 3], [40, 4], [52, 5], [83, 8]] as const) {
    const nodes = await drawn($, pane(width, 'widget', rows))
    expect(inside(nodes)).toEqual(['card-compact'])
    expect([ofType(nodes, 'Button').length, ofType(nodes, 'Client').length, lights(nodes).length]).toEqual([0, 0, 0])
    for (const share of ['75%', '31%', '88%']) expect([width, saying(nodes).includes(share)]).toEqual([width, true])
  }
  // The most urgent takes the first line that is free.
  expect(saying(await drawn($, pane(52, 'widget', 4)))).toContain('Memory')
})

test('above the prompt the pane is one card with the light, and a gauge opens in it', async ($: any, on: any) => {
  seat(on, DECK, CALM)
  for (const width of WIDTHS) {
    const nodes = await drawn($, pane(width, 'inline', 8))
    expect([width, inside(nodes), lights(nodes).length]).toEqual([width, ['card-compact'], 1])
    expect(saying(nodes)).toContain('75%')
  }
  const nodes = await pressed($, pane(83, 'inline', 8), 'context')
  expect(keyed(nodes, 'more-')).toEqual(['more-context'])
  expect(saying(nodes)).toContain('102k')
})

// ---------------------------------------------------------------- the other tools

const cardOf = (nodes: Node[], name: string) => under(nodes.find(node => node.props.key === `card-${name}`)!)
/** The sizes of the rings in a card, one for each. */
const rings = (nodes: Node[]) =>
  ofType(nodes, 'Svg').filter(({ props }) => /<circle[^>]*stroke=/.test(props.source) && !/viewBox="0 0 16 16"/.test(props.source))

/** The sizes of Claude's rings, of the other tools' and of the contexts of their runs. */
const TOOL_RING = 30

test("the limits of Codex and Gemini stand with the session's as smaller rings, and as bars where two do not fit", async ($: any, on: any) => {
  seat(on, DECK, SNAP)
  for (const width of [52, 83, 150]) {
    const nodes = await drawn($, pane(width))
    const sizesIn = (name: string) => rings(cardOf(nodes, name)).map(node => node.props.width as number)
    const session = sizesIn('session')
    expect([width, session.filter(size => size > TOOL_RING).length, session.filter(size => size === TOOL_RING).length]).toEqual([width, 4, 3])
    // The contexts of two runs; a run of Gemini has no known size of its context.
    expect([width, sizesIn('agents')]).toEqual([width, [14, 14]])
  }
  const narrow = cardOf(await drawn($, pane(40)), 'session')
  expect(rings(narrow).length).toBe(0)
  expect(ofType(narrow, 'Text').map(wordsOf)).toContain('12%')
})

test('a narrow card keeps what matters most: every gauge as a bar of the whole width, and what failed before what passed', async ($: any, on: any) => {
  seat(on, DECK, SNAP)
  for (const width of [28, 34, 40]) {
    const nodes = await drawn($, pane(width))
    const session = cardOf(nodes, 'session')
    expect([width, rings(session).length]).toEqual([width, 0])
    // The bar of each gauge stands alone on its line.
    const lines = session.filter(node => node.type === 'Box' && (node.children ?? []).length === 1 && under(node).filter(child => child.type === 'Svg' && child.props.width === 4096).length === 1)
    expect([width, lines.length > 0]).toEqual([width, true])
    // Where not even `1 failed` fits, its number stands alone in red.
    const tests = cardOf(nodes, 'unity')
    const isRed = tests.some(node => node.type === 'Text' && node.props.color === COLORS.bad && wordsOf(node) === '1')
    expect([width, isRed, width === 28 || /1 failed/.test(saying(tests))]).toEqual([width, true, true])
  }
})

test('one limit alone is as wide as each of two, and a tool without limits has only its runs', async ($: any, on: any) => {
  const { mine } = seat(on, DECK, SNAP)
  const partsOf = async (width: number, row: string) => {
    const halves = (node: Node) => (node.children ?? []).filter(isNode).filter(child => child.props?.width === '0%')
    const line = cardOf(await drawn($, pane(width)), 'session').find(node => halves(node).some(half => keyed(under(half), 'row-').includes(`row-${row}`)))!
    return halves(line).length
  }
  // From a width on the tool's name is a column of its own, so that its windows stand under those of the session.
  expect([await partsOf(52, 'codex-300'), await partsOf(52, 'gemini-10080')]).toEqual([2, 2])
  expect([await partsOf(83, 'codex-300'), await partsOf(83, 'gemini-10080')]).toEqual([3, 3])
  mine.snap = { shape: 'snap-5', value: { ...SNAP, gemini: { ...SNAP.gemini, limits: [] } } }
  const without = await drawn($, pane(66))
  expect(keyed(cardOf(without, 'session'), 'row-gemini')).toEqual([])
  expect(keyed(cardOf(without, 'agents'), 'row-job-g1')).toEqual(['row-job-g1'])
})

test('the ring of another tool keeps the even pace, warns by it, and is grey once its reading is old', async ($: any, on: any) => {
  const { mine } = seat(on, DECK, SNAP)
  const HOUR = 60 * MIN
  /** The ring of a Gemini week with `pct` used after `passed` percent of it. */
  const week = async (pct: number, passed: number, age = 0) => {
    const limit = { pct, resetsAt: NOW + 168 * HOUR * (1 - passed / 100), minutes: 10_080, at: NOW - age }
    mine.snap = { shape: 'snap-5', value: { ...SNAP, codex: null, gemini: { ...SNAP.gemini, limits: [limit] } } }
    const source = String(rings(cardOf(await drawn($, pane(66)), 'session')).find(node => node.props.width === TOOL_RING)!.props.source)
    const { gemini, warn, bad } = COLORS
    return { inks: [gemini, warn, bad].filter(ink => source.includes(ink)), hasMark: source.includes('<line') }
  }
  expect(await week(40, 60)).toEqual({ inks: [COLORS.gemini], hasMark: true })
  expect(await week(60, 43)).toEqual({ inks: [COLORS.gemini, COLORS.warn], hasMark: true })
  expect(await week(78, 43)).toEqual({ inks: [COLORS.warn], hasMark: true })
  expect(await week(78, 90)).toEqual({ inks: [COLORS.warn], hasMark: true })
  expect(await week(93, 50)).toEqual({ inks: [COLORS.bad], hasMark: true })
  expect(await week(78, 43, 3 * HOUR)).toEqual({ inks: [], hasMark: true })
  expect(await week(78, 100)).toEqual({ inks: [], hasMark: false })
})

test('a limit is ahead of the time only from where its details give a forecast, not in the first part of its window', async ($: any, on: any) => {
  const { mine } = seat(on, DECK, SNAP)
  const at = pane(66)
  const weekAt = async (passed: number, pct: number) => {
    const resetsAt = NOW + 168 * 60 * MIN * (1 - passed / 100)
    mine.snap = { shape: 'snap-5', value: { ...SNAP, codex: null, gemini: { ...SNAP.gemini, limits: [{ pct, resetsAt, minutes: 10_080, at: NOW }] } } }
    mine.usage = { ...(DECK.usage as object), limits: [{ kind: 'seven_day', pct, resetsAt }] }
    const open = await pressed($, at, 'gemini-10080')
    const details = wordsOf(open.find(node => node.props.key === 'more-gemini-10080'))
    await pressed($, at, 'gemini-10080')
    const isYellow = (isTool: boolean) =>
      rings(cardOf(open, 'session')).some(node => (node.props.width === TOOL_RING) === isTool && String(node.props.source).includes(COLORS.warn))
    return { gemini: isYellow(true), hasForecast: details.includes(en.limits.atThisPace), claude: isYellow(false) }
  }
  expect(await weekAt(1.6, 12)).toEqual({ gemini: false, hasForecast: false, claude: false })
  expect(await weekAt(2.5, 12)).toEqual({ gemini: true, hasForecast: true, claude: true })
  // A high number needs no pace to be one.
  expect((await weekAt(1.6, 80)).gemini).toBe(true)
})

test("agy's four limits stand as two pairs, the second under the name of its models, each in a state of its own", async ($: any, on: any) => {
  const { mine } = seat(on, DECK, SNAP)
  const own = [{ pct: 3, resetsAt: NOW + 240 * MIN, minutes: 300, at: NOW }, { pct: 12, resetsAt: NOW + 90 * 60 * MIN, minutes: 10_080, at: NOW }]
  const others = [{ ...own[0], pct: 95, isOther: true }, { ...own[1], pct: 0, resetsAt: null, isOther: true }]
  const gemini = async (width: number, limits: object[]) => {
    mine.snap = { shape: 'snap-5', value: { ...SNAP, codex: null, gemini: { ...SNAP.gemini, limits } } }
    return cardOf(await drawn($, pane(width)), 'session')
  }
  for (const width of [40, 52, 83, 150]) {
    const nodes = await gemini(width, [...own, ...others])
    expect([width, keyed(nodes, 'row-gemini')]).toEqual([width, ['300', '10080', 'other-300', 'other-10080'].map(id => `row-gemini-${id}`)])
    const words = ofType(nodes, 'Text').map(wordsOf)
    const order = ['3%', '12%', 'Claude/GPT in agy', '95%', '0%'].map(word => words.indexOf(word))
    expect([width, order.includes(-1), order]).toEqual([width, false, [...order].sort((a, b) => a - b)])
    const pictures = ofType(nodes, 'Svg').filter(node => /used|%/.test(node.props.alt)).map(node => [node.props.alt, node.props.source.includes(COLORS.bad)])
    expect(pictures.slice(-4)).toEqual([
      ['5 hours: 3% used, 20% of the time gone', false],
      ['7 days: 12% used, 46% of the time gone', false],
      ['Claude/GPT in agy 5 hours: 95% used, 20% of the time gone', true],
      ['Claude/GPT in agy 7 days: 0%', false],
    ])
  }
  expect(ofType(await gemini(52, own), 'Text').map(wordsOf)).not.toContain('Claude/GPT in agy')
})

// ---------------------------------------------------------------- pictures and words

test('over the own colour yellow is for the part used ahead of the time, and for nothing else', () => {
  const share = { ink: COLORS.claude, over: COLORS.warn }
  for (const picture of [ringPicture, barPicture]) {
    expect(picture({ ...share, pct: 88, mark: 71 })).toContain(COLORS.warn)
    expect(picture({ ...share, pct: 88, mark: 71 })).toContain(COLORS.claude)
    expect(picture({ ...share, pct: 60, mark: 71 })).not.toContain(COLORS.warn)
    expect(picture({ ...share, pct: 88, mark: null })).not.toContain(COLORS.warn)
  }
  expect([isAhead({ ...share, pct: 72, mark: 71 }), isAhead({ ...share, pct: 73, mark: 71 })]).toEqual([false, true])
})

test('a lane keeps its work inside, however short or early', () => {
  const placed = (from: number, to: number) => /<rect x="([\d.]+)%" width="([\d.]+)%"/.exec(lanePicture(from, to, COLORS.good))!.slice(1).map(Number)
  expect(placed(25, 75)).toEqual([25, 50])
  expect(placed(100, 100)).toEqual([98, 2])
  expect(placed(-40, 30)).toEqual([0, 30])
})

test('an icon is drawn in the colour and the size asked', () => {
  expect(iconPicture('branch', '#123456', 14)).toMatch(/width="14" height="14".*stroke="#123456"/)
  expect(iconPicture('branch', '#123456')).not.toBe(iconPicture('git', '#123456'))
})

test('a path too long for its line is cut from the left, and its file stays', () => {
  const long = 'Edit D:\\Projects\\shop\\packages\\checkout\\src\\currency-table.ts'
  expect(shortPaths(long, 1000, 'footnote')).toBe(long)
  const short = shortPaths(long, 200, 'footnote')
  expect(short).toMatch(/^Edit …\\.*currency-table\.ts$/)
  expect(pxOf(short, 'footnote')).toBeLessThanOrEqual(200)
  expect(shortPaths('Bash npm test', 10, 'footnote')).toBe('Bash npm test')
})

test('the estimate of a name leaves it the room it takes in the app, in letters wide and narrow', () => {
  // Measured in Segoe UI Semibold at the footnote's 13 px.
  const measured: [string, number][] = [['main', 29.3], ['mmm', 34.6], ['summary', 54.4], ['дозволи', 51.4], ['Payment docs', 82.6], ['Checkout copy', 87.4]]
  for (const [name, px] of measured) {
    expect([name, pxOf(name, 'footnote') >= px, pxOf(name, 'footnote') <= px * 1.15]).toEqual([name, true, true])
  }
})

test('the names in the log get a column they fit whole, unless the card is narrow', async ($: any, on: any) => {
  const line = { at: NOW - MIN, agentId: null, kind: 'info', text: 'Bash npm test' }
  seat(on, { ...DECK, log: [{ ...line, who: 'Payment docs' }] }, SNAP)
  const roomOf = async (width: number) => {
    const boxes = ofType(cardOf(await drawn($, pane(width)), 'log'), 'Box').filter(box => wordsOf(box) === 'Payment docs' && typeof box.props.width === 'number')
    expect([width, boxes.length]).toEqual([width, 1])
    return boxes[0]!.props.width * 7.5
  }
  expect(await roomOf(66)).toBeGreaterThanOrEqual(82.6)
  expect(await roomOf(42)).toBeLessThan(82.6)
})

test('the button of a row is its whole zone: as much room at both ends, inside the button, and above what moves', async ($: any, on: any) => {
  seat(on, DECK, SNAP, probe)
  const isBoxed = await takesBoxes($)
  const boxesOf = (node: Node) => (node.children ?? []).filter((child): child is Node => isNode(child) && child.type === 'Box')
  let checked = 0
  for (const columns of [40, 52, 83, 150]) {
    const nodes = await drawn($, pane(columns))
    for (const key of ['CPU', 'GPU', 'job-a', 'RAM']) {
      const rowBox = nodes.find(node => node.type === 'Box' && node.props.key === `row-${key}`)!
      expect([columns, key, rowBox.props.padding, rowBox.props.paddingLeft]).toEqual([columns, key, 0, undefined])
      // Before 2.1.352 the name alone is the button, and the body stands in the row itself.
      const holder = isBoxed ? under(rowBox).find(node => node.type === 'Button')! : rowBox
      const body = boxesOf(holder).find(node => node.props.position !== 'absolute')!
      expect([columns, key, body.props.paddingLeft, boxesOf(body).at(-1)?.props.width]).toEqual([columns, key, 1.5, 1.5])
      checked += 1
    }
    const parts = under(nodes.find(node => node.type === 'Box' && node.props.key === 'row-job-a')!)
    const [clockAt, buttonAt] = [parts.findIndex(node => node.type === 'Client'), parts.findIndex(node => node.type === 'Button')]
    expect([columns, clockAt >= 0, clockAt < buttonAt]).toEqual([columns, true, true])
  }
  expect(checked).toBe(16)
})

test('a tool that does nothing keeps its limits on the cards, without its old runs, and its alert stays', async ($: any, on: any) => {
  const { mine } = seat(on, DECK, SNAP)
  const idle = { ...SNAP.codex, limits: [{ ...SNAP.codex.limits[0], pct: 93 }, SNAP.codex.limits[1]], runs: [run('old', 'harbour-review-0', { status: 'done', endedAt: NOW - 11 * MIN })] }
  mine.snap = { shape: 'snap-5', value: { ...SNAP, codex: idle } }
  const nodes = await drawn($, pane(66))
  expect(keyed(cardOf(nodes, 'session'), 'row-codex').length).toBeGreaterThan(0)
  expect(saying(nodes)).not.toContain('harbour-review-0')
  expect(nodes.find(node => node.props.key === 'row-idle-tools')).toBeUndefined()
  expect(wordsOf(nodes.find(node => node.props.key === 'card-alerts'))).toContain('Codex 5 hours')
})

test('a tool that is installed but has told no limits has its place in one quiet row', async ($: any, on: any) => {
  const { mine } = seat(on, DECK, SNAP)
  const at = pane(66)
  mine.snap = { shape: 'snap-5', value: { ...SNAP, codex: { ...SNAP.codex, limits: [], runs: [] } } }
  const nodes = await drawn($, at)
  expect(wordsOf(nodes.find(node => node.props.key === 'row-idle-tools'))).toContain('Codex')
  expect(wordsOf((await pressed($, at, 'idle-tools')).find(node => node.props.key === 'more-idle-tools'))).toContain('/wavedeck limits')
})

test("Claude's limits say whose they are only beside the limits of another tool", async ($: any, on: any) => {
  const { mine } = seat(on, DECK, SNAP)
  const isNamed = async (width: number) => ofType(cardOf(await drawn($, pane(width)), 'session'), 'Text').map(wordsOf).includes('Claude')
  expect([await isNamed(40), await isNamed(83)]).toEqual([true, true])
  mine.snap = { shape: 'snap-5', value: { ...SNAP, codex: null, gemini: null } }
  expect([await isNamed(40), await isNamed(83)]).toEqual([false, false])
})
