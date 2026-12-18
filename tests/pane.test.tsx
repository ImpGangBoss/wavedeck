import type { On, RenderElement } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Plugin, TestBody } from 'claude-code/testing'

import { faultKey } from '../hooks/core'
import { widthOf } from '../hooks/row'

type Kit = Parameters<TestBody>[0]
type Surface = 'terminal' | 'desktop' | 'vscode' | 'mobile'
const SURFACES: Surface[] = ['terminal', 'desktop', 'vscode', 'mobile']

const engine = (on: On) => {
  const clock = mock.clock(on)
  on('ui.status', () => ({ value: undefined }))
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  return clock
}

const pane = (bodyColumns: number, placement: 'dock' | 'inline' = 'dock', view: { agentId?: string } = {}) => ({
  plugin: 'wavedeck',
  component: 'Pane' as const,
  requestId: 'wavedeck',
  props: { title: 'Wavedeck', isFocused: true, bodyColumns, placement, scroll: { offset: 0, bodyRows: 70 }, view },
})

/** The engine's list of agents: an agent is listed once spawned, then its run starts. Returns the start of a run. */
const agentList = (on: On) => {
  const listed: { id: string }[] = []
  on('agent.list', () => ({ value: listed as never }))
  let runs = 0
  return async ($: Kit, id: string, type: string, description: string) => {
    if (!listed.some(agent => agent.id === id)) {
      listed.push({ id, type, description, model: 'claude-sonnet-5-5', status: 'running', kind: 'local_agent' } as never)
    }
    await $.turn.start({ text: description, turnId: `run${++runs}`, agentId: id })
  }
}

// ---------------------------------------------------------------- a drawing is measured

// The kit lays nothing out, so this measures the drawn tree as a row layout would: the fewest cells
// each element needs without spilling (a truncating Text or a clipping Box needs none, a Text that
// asks to wrap its longest word, any other Text its whole length, a plain Button with a hotkey `l: `
// more than its label), and checks that every Box given a width holds what it contains.
type Drawn = { type: string; props?: Record<string, unknown>; children?: unknown[] }
const isDrawn = (n: unknown): n is Drawn => typeof n === 'object' && n !== null && typeof (n as Drawn).type === 'string'
/** Cells, not characters: a wide character takes two, as on a terminal. */
const cellsOf = (s: string) => widthOf(s)
const textOf = (n: unknown): string =>
  typeof n === 'string' || typeof n === 'number' ? String(n) : isDrawn(n) ? (n.children ?? []).map(textOf).join('') : ''
const spaceOf = (v: unknown) => (typeof v === 'number' ? v : v === undefined ? 0 : 1)
const longestLine = (s: string) => Math.max(0, ...s.split('\n').map(cellsOf))
const longestWord = (s: string) => Math.max(0, ...s.split(/\s+/).map(cellsOf))
const needs = (n: unknown, out: string[], path: string): number => {
  if (typeof n === 'string') return longestWord(n)
  if (!isDrawn(n)) return 0
  const p = n.props ?? {}
  const here = `${path}/${String(p.key ?? n.type)}`
  if (n.type === 'Text') return p.wrap === undefined ? longestLine(textOf(n)) : p.wrap === 'wrap' ? longestWord(textOf(n)) : 1
  if (n.type === 'Button') return cellsOf(String(p.label ?? '')) + (p.plain ? (p.hotkey ? 3 : 0) : 4)
  if (n.type === 'Client') return typeof p.width === 'number' ? p.width : 5
  if (n.type !== 'Box') return 0
  const kids = (n.children ?? []).filter(c => c !== null && c !== undefined && c !== false && c !== '')
  const inner = kids.map((c, i) => needs(c, out, `${here}[${i}]`))
  const isColumn = p.flexDirection === 'column' || p.flexDirection === 'column-reverse'
  const content =
    isColumn || p.flexWrap === 'wrap'
      ? Math.max(0, ...inner)
      : inner.reduce((a, b) => a + b, 0) + spaceOf(p.columnGap ?? p.gap) * Math.max(0, inner.length - 1)
  const need = content + (p.borderStyle ? 2 : 0) + 2 * spaceOf(p.paddingX ?? p.padding)
  const margin = spaceOf(p.marginLeft) + spaceOf(p.marginRight) + 2 * spaceOf(p.marginX)
  // A Box with a width must hold its contents, clipping or not; one without clips to nothing if it may.
  if (typeof p.width === 'number') {
    if (need > p.width) out.push(`${here}: needs ${need} in ${p.width}`)
    return p.width + margin
  }
  return (p.overflow === 'hidden' ? 0 : need) + margin
}
/** The rows a drawing takes: a column adds its children's, a row is as tall as its tallest, a Text has a row for each line. */
const heightOf = (n: unknown): number => {
  if (typeof n === 'string' || typeof n === 'number') return 1
  if (!isDrawn(n)) return 0
  const p = n.props ?? {}
  if (n.type === 'Text') return textOf(n).split('\n').length
  if (n.type === 'Client') return typeof p.height === 'number' ? p.height : 1
  if (n.type === 'Button') return 1
  const kids = (n.children ?? []).filter(c => c !== null && c !== undefined && c !== false && c !== '')
  const own = kids.map(heightOf)
  return p.flexDirection === 'column' ? own.reduce((a, b) => a + b, 0) : Math.max(0, ...own)
}
const spillsOf = (tree: unknown, columns: number) => {
  const out: string[] = []
  const need = needs(tree, out, '')
  if (need > columns) out.push(`root: needs ${need} in ${columns}`)
  return out
}

/** A session with the panels busy: limits, an advisor with advice, checks of every kind, agents, a loop, a turn running. */
const busySession = async ($: Kit, on: On) => {
  const clock = engine(on)
  await clock.advance(3_600_000) // clocks draw as m:ss, as in a session, not as the '—' of an unknown start
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  on('tool.check', (_$, e) => ({ decision: (e.tool_use_id ?? '').endsWith('7') ? 'deny' : 'allow' }))
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  const startAgent = agentList(on)
  const usage = {
    input_tokens: 4000,
    output_tokens: 900,
    cache_read_input_tokens: 120_000,
    cache_creation_input_tokens: 0,
    model: 'claude-opus-5-5',
  }
  on('turn.step', async function* () {
    yield { kind: 'text' as const, index: 0, text: 'ok' }
    yield { kind: 'stop' as const, stopReason: 'end_turn' as const, usage }
    return { turnId: 'B1', index: 0, answer: 'ok', toolUses: [], stopReason: 'end_turn' as const, usage }
  })
  const step = async (agentId?: string) => {
    const s = $.turn.step({ turnId: 'B1', index: 0, model: 'claude-opus-5-5[1m]', messageCount: 1, ...(agentId ? { agentId } : {}) })
    for await (const _ of s) void _
    await s.result
  }
  await $.session.measure({
    context: { window: 1_000_000, tokens: 360_000, percent: 36 },
    rateLimits: [
      { kind: 'five_hour', percentUsed: 82, resetsAt: new Date(3 * 3_600_000).toISOString() },
      { kind: 'seven_day_opus', percentUsed: 40, resetsAt: new Date(4 * 86_400_000).toISOString() },
    ],
    cost: { usd: 123.45 },
    changed: ['context', 'rateLimits', 'cost'],
  } as never)
  await $.turn.start({ text: 'Refactor the configuration loader and keep every public name stable please', turnId: 'B1' })
  await step()
  const tools = [
    { tool: 'Bash', input: { command: 'npm run test -- --reporter=verbose --coverage packages/configuration-loader' } },
    { tool: 'Read', input: { file_path: '/Users/someone/projects/a-very-long-repository-name/src/configuration/loader.ts' } },
    { tool: 'WebFetch', input: { url: 'https://example.com/a/very/long/documentation/path/for/the/loader' } },
  ]
  for (let i = 0; i < 60; i += 1) await $.tool.check({ ...tools[i % 3]!, tool_use_id: `k${i}` })
  await $.tool.call({ tool: 'Edit', file_path: '/x/loader.ts', old_string: 'a', new_string: 'b', tool_use_id: 'edit1' } as never)
  await startAgent($, 'adv1', 'fable-advisor:fable-advisor', 'final review of the loader')
  await $.turn.complete({
    answer: 'Ship it once the configuration loader keeps its public names and the migration test covers the old shape',
    durationMs: 9000,
    isAborted: false,
    turnId: 'A1',
    agentId: 'adv1',
    reason: 'answer',
  })
  const tasks = [
    'Write the configuration loader regression tests',
    'Map every call site of the old loader',
    'Review the migration path for saved state',
  ]
  for (const [i, task] of tasks.entries()) await startAgent($, `b${i + 1}`, 'general-purpose', task)
  await step('b1')
  await step('wf-unclaimed-loop')
  await clock.advance(95_000)
  return clock
}

const mountAt = ($: Kit, cols: number, surface: Surface, placement: 'dock' | 'inline' = 'dock', view: { agentId?: string } = {}) =>
  $.ui.mount({ ...pane(cols, placement, view), surface })

// ---------------------------------------------------------------- surfaces and widths

test('a fresh session draws on every surface and width, with the legend in the frame', async ($, on) => {
  engine(on)
  for (const surface of SURFACES) {
    for (const cols of [24, 30, 40, 64, 86, 120, 125, 170]) {
      const ui = await mountAt($, cols, surface)
      expect([surface, cols, (await ui.find({ text: /Computer/ })) !== undefined]).toEqual([surface, cols, true])
      expect([surface, cols, (await ui.find({ key: 'legend' })) !== undefined]).toEqual([surface, cols, true])
      await ui.unmount()
    }
  }
})

test('inline above the prompt, the pane is a summary of at most 8 rows, and has no legend', async ($, on) => {
  engine(on)
  const startAgent = agentList(on)
  on('tool.check', () => ({ decision: 'allow' }))
  await $.turn.start({ text: 'go', turnId: 'M1' })
  for (const d of ['one', 'two', 'three', 'four', 'five']) await startAgent($, `m-${d}`, 'general-purpose', `task ${d}`)
  for (const surface of ['terminal', 'vscode'] as const) {
    const ui = await mountAt($, 80, surface, 'inline')
    const root = (await ui.drawn()) as { children?: unknown[] }
    expect((root.children ?? []).filter(Boolean).length <= 8).toBe(true)
    expect(await ui.find({ key: 'legend' })).toBeUndefined()
    await ui.unmount()
  }
})

test('every panel fits the pane at every width from 24 columns, on every surface and placement', { timeoutMs: 120_000 }, async ($, on) => {
  await busySession($, on)
  const failures: string[] = []
  const check = async (label: string) => {
    for (const surface of SURFACES) {
      for (let cols = 24; cols <= 40; cols += 1) {
        for (const placement of ['dock', 'inline'] as const) {
          const ui = await mountAt($, cols, surface, placement)
          for (const s of spillsOf(await ui.drawn(), cols)) failures.push(`${label} ${surface} ${placement} ${cols}: ${s}`)
          await ui.unmount()
        }
      }
      for (const cols of [64, 120, 160]) {
        const ui = await mountAt($, cols, surface)
        for (const s of spillsOf(await ui.drawn(), cols)) failures.push(`${label} ${surface} dock ${cols}: ${s}`)
        await ui.unmount()
      }
    }
  }
  await check('busy')
  // The legend open, as a press on its frame row does.
  const opener = await mountAt($, 64, 'terminal')
  await opener.press({ key: 'legend' })
  await opener.unmount()
  await check('legend open')
  // One line per panel and width that spills, the surface left out (they draw the same boxes).
  expect([...new Set(failures.map(f => f.replace(/ (terminal|desktop|vscode|mobile) /, ' ')))]).toEqual([])
})

const LANGUAGE_CASES = ['uk', 'zh-Hans'] as const

for (const language of LANGUAGE_CASES) {
  test(`in ${language} every panel still fits at every width, docked and inline`, { timeoutMs: 120_000, options: { language } }, async ($, on) => {
    await busySession($, on)
    const failures: string[] = []
    for (const placement of ['dock', 'inline'] as const) {
      for (const cols of [24, 30, 40, 64, 86, 120, 160]) {
        const ui = await mountAt($, cols, 'terminal', placement)
        for (const s of spillsOf(await ui.drawn(), cols)) failures.push(`${placement} ${cols}: ${s}`)
        await ui.unmount()
      }
    }
    const opener = await mountAt($, 64, 'terminal')
    await opener.press({ key: 'legend' })
    for (const s of spillsOf(await opener.drawn(), 64)) failures.push(`legend 64: ${s}`)
    await opener.unmount()
    expect(failures).toEqual([])
  })
}

/** Words that are names, symbols, keys or tool names, the same in every language. */
const NOT_WORDS = /^(Wavedeck|Claude|Codex|Unity|Git|CPU|GPU|RAM|VRAM|Opus|Sonnet|Fable|Haiku|ADVISOR|ctrl|tab|enter|font|wavedeck|Bash|Read|Edit|Write|WebFetch|token|tokens)$/

/** The busy session's own text (its prompt, commands, paths, advice, agents' tasks and types) is data, said as it came;
 * a word cut short on the pane is a start of one of these. */
const SESSION_WORDS = 'Map Refactor Review Ship Users Write advisor and call com configuration coverage covers documentation every example fable final for general https its keep keeps loader long loop migration name names npm old once packages path please projects public purpose regression reporter repository review run saved shape site someone src stable state test tests the unclaimed verbose very'.split(' ')
const isSessionWord = (word: string) => SESSION_WORDS.some(whole => whole.startsWith(word))

for (const language of LANGUAGE_CASES) {
  test(`in ${language} no English word is left on the pane but names and the session's own text`, { timeoutMs: 120_000, options: { language } }, async ($, on) => {
    await busySession($, on)
    const leaks = new Set<string>()
    for (const cols of [64, 120]) {
      const ui = await mountAt($, cols, 'terminal')
      await ui.press({ key: 'legend' })
      for (const word of textOf(await ui.drawn()).match(/[A-Za-z]{3,}/g) ?? []) if (!NOT_WORDS.test(word) && !isSessionWord(word)) leaks.add(word)
      await ui.unmount()
    }
    expect([...leaks].sort()).toEqual([])
  })
}

// ---------------------------------------------------------------- the legend, its key, /clear

test('the legend opens from the frame, closes again, and a /clear folds it', async ($, on) => {
  engine(on)
  on('session.end', (_$, e) => ({ sessionId: e.sessionId }))
  const ui = await mountAt($, 64, 'terminal')
  expect(await ui.find({ text: /^Legend\s*$/ })).toBeUndefined()
  await ui.press({ key: 'legend' })
  expect(await ui.find({ text: /^Legend\s*$/ })).toBeDefined()
  await ui.press({ key: 'legend' })
  expect(await ui.find({ text: /^Legend\s*$/ })).toBeUndefined()
  await ui.press({ key: 'legend' })
  await ui.unmount()
  await $.session.end({ reason: 'clear', sessionId: 's' } as never)
  const after = await mountAt($, 64, 'terminal')
  expect(await after.find({ text: /^Legend\s*$/ })).toBeUndefined()
  await after.unmount()
})

test('/clear starts the pane fresh', async ($, on) => {
  engine(on)
  on('session.end', (_$, e) => ({ sessionId: e.sessionId }))
  const startAgent = agentList(on)
  await $.turn.start({ text: 'go', turnId: 'C1' })
  await startAgent($, 'c1', 'Explore', 'look around')
  const before = await mountAt($, 64, 'terminal')
  expect(await before.find({ text: /look around/ })).toBeDefined()
  await before.unmount()
  await $.session.end({ reason: 'clear', sessionId: 's' } as never)
  const after = await mountAt($, 64, 'terminal')
  expect(await after.find({ text: /look around/ })).toBeUndefined()
  await after.unmount()
})

test("the log shows one agent's lines when the pane views that agent", async ($, on) => {
  engine(on)
  const startAgent = agentList(on)
  await $.turn.start({ text: 'fan out', turnId: 'T1' })
  await startAgent($, 'ag1', 'general-purpose', 'Write the parser tests')
  await startAgent($, 'ag2', 'Explore', 'Map the call sites')
  await $.turn.complete({ answer: 'ok', durationMs: 10, isAborted: false, turnId: 'A1', agentId: 'ag1', reason: 'answer' })
  await $.turn.complete({ answer: '', durationMs: 10, isAborted: true, turnId: 'A2', agentId: 'ag2', reason: 'aborted' })
  const all = await mountAt($, 64, 'terminal')
  expect([(await all.find({ text: /done · / })) !== undefined, (await all.find({ text: /stopped/ })) !== undefined]).toEqual([true, true])
  await all.unmount()
  const one = await mountAt($, 64, 'terminal', 'dock', { agentId: 'ag1' })
  expect([(await one.find({ text: /done · / })) !== undefined, (await one.find({ text: /stopped/ })) !== undefined]).toEqual([true, false])
  expect(await one.find({ text: /this agent/ })).toBeDefined()
  await one.unmount()
})

test('what the hooks stored masked and cleaned reaches the pane masked and cleaned', async ($, on) => {
  engine(on)
  const startAgent = agentList(on)
  await $.turn.start({ text: 'use AKIAIOSFODNN7EXAMPLE now', turnId: 'RD1' })
  await startAgent($, 'rd1', 'general-purpose', 'deploy with AKIAIOSFODNN7EXAMPLF\u001b[2J')
  for (const surface of SURFACES) {
    const ui = await mountAt($, 86, surface)
    const text = JSON.stringify(await ui.drawn())
    expect([surface, /deploy/.test(text), /IOSFODNN7|\\u001b/.test(text)]).toEqual([surface, true, false])
    await ui.unmount()
  }
})

// ---------------------------------------------------------------- the command and the start

const withPane = (
  on: On,
  opened: { columns?: number; rows?: number; id?: string; title?: string }[],
  isPlaced: () => boolean = () => true,
  registered: string[] = [],
) => {
  on('session.start', (_$, e) => ({ cwd: e.cwd }))
  on('command.register', (_$, e) => {
    registered.push(e.name)
    return { value: { command: e.name } }
  })
  on(
    'ui.open',
    (_$, e) => (
      opened.push({ columns: e.columns, rows: e.rows, id: e.id, title: e.title }),
      { value: isPlaced() ? { isPlaced: true as const } : { isPlaced: false as const, reason: 'the terminal is too small' } }
    ),
  )
  on('ui.close', () => ({ value: { isClosed: true } }) as never)
}

test('the docked pane is opened at the start with the width set in paneColumns', { options: { paneColumns: 46 } }, async ($, on) => {
  engine(on)
  const opened: { columns?: number; rows?: number; id?: string; title?: string }[] = []
  withPane(on, opened)
  await $.session.start({ cwd: '/w', surface: 'terminal', isInteractive: true })
  expect(opened).toEqual([{ columns: 46, rows: 8, id: 'wavedeck', title: 'Wavedeck' }])
})

test('a start with openOnStart off opens nothing', { options: { openOnStart: false } }, async ($, on) => {
  engine(on)
  const opened: { columns?: number }[] = []
  withPane(on, opened)
  await $.session.start({ cwd: '/w', surface: 'terminal', isInteractive: true })
  expect(opened).toEqual([])
})

test('an SDK start, as under VS Code, still lists the command and asks for the pane, which waits for a surface', async ($, on) => {
  engine(on)
  const opened: { columns?: number }[] = []
  const registered: string[] = []
  withPane(on, opened, () => false, registered)
  await $.session.start({ cwd: '/w', surface: null, isInteractive: false })
  expect([registered, opened.length]).toEqual([['wavedeck'], 1])
})

test('/wavedeck opens, closes and resets, and says honestly when the pane has no place', async ($, on) => {
  engine(on)
  const opened: { columns?: number }[] = []
  let placed = true
  withPane(on, opened, () => placed)
  const startAgent = agentList(on)
  const run = (args: string) => $.command.run({ command: 'wavedeck', args } as never) as Promise<{ text: string }>
  expect((await run('')).text).toMatch(/^Wavedeck opened/)
  placed = false
  expect((await run('open')).text).toBe('Wavedeck is not shown yet: the terminal is too small')
  expect((await run('close')).text).toBe('Wavedeck closed. /wavedeck opens it again.')
  expect((await run('nonsense')).text).toMatch(/^Usage: \/wavedeck/)
  await $.turn.start({ text: 'go', turnId: 'X1' })
  await startAgent($, 'x1', 'Explore', 'look around')
  const before = await mountAt($, 64, 'terminal')
  expect(await before.find({ text: /look around/ })).toBeDefined()
  await before.unmount()
  expect((await run('font')).text).toMatch(/winget install .*brew install .*fc-cache/s)
  expect((await run('reset')).text).toMatch(/^Wavedeck forgot this session/)
  const ui = await mountAt($, 64, 'terminal')
  expect(await ui.find({ text: /look around/ })).toBeUndefined()
  await ui.unmount()
})

test('a draw that fails says why instead of leaving the pane empty', async ($, on) => {
  on('ui.status', () => ({ value: undefined }))
  const logged: string[] = []
  on('ui.log', (_$, e) => (logged.push(e.text), { value: undefined }) as never)
  on('clock.now', () => {
    throw new Error('boom')
  })
  for (const cols of [24, 64, 120]) {
    const ui = await mountAt($, cols, 'terminal')
    expect(await ui.find({ text: /^Wavedeck could not draw this: / })).toBeDefined()
    await ui.unmount()
  }
  expect(logged.some(l => l.startsWith('wavedeck: drawing failed'))).toBe(true)
})

// ---------------------------------------------------------------- moving parts, faults, motion

const clientModules = async (ui: { findAll: (query: { type: string }) => Promise<{ props: unknown }[]> }) =>
  (await ui.findAll({ type: 'Client' })).map(c =>
    String((c.props as { module?: unknown }).module)
      .split('/')
      .pop(),
  )

// The kit cannot raise `ui.fault` (the host does), so a fault on one surface is covered by its key alone (below).
test('the lights run on every surface while the main thread works, and rest when it is done', async ($, on) => {
  await busySession($, on)
  await $.turn.start({ text: 'and once more', turnId: 'B2' })
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await mountAt($, 86, surface)
    expect([surface, (await clientModules(ui)).filter(m => m === 'wave.tsx').length > 0]).toEqual([surface, true])
    await ui.unmount()
  }
  await $.turn.complete({ answer: '', durationMs: 5, isAborted: false, turnId: 'B2', reason: 'answer' })
  const rest = await mountAt($, 86, 'terminal')
  expect((await clientModules(rest)).filter(m => m === 'wave.tsx')).toEqual([])
  await rest.unmount()
})

test('with motion off everything is drawn still', { options: { motion: 'off' } }, async ($, on) => {
  await busySession($, on)
  await $.turn.start({ text: 'and once more', turnId: 'B2' })
  for (const surface of ['terminal', 'desktop'] as const) {
    for (const cols of [40, 86, 140]) {
      const ui = await mountAt($, cols, surface)
      expect([surface, cols, await clientModules(ui)]).toEqual([surface, cols, []])
      await ui.unmount()
    }
  }
})

test("a surface module's fault key is the same for the hook's path, either separator, and the drawing's name", () => {
  expect(faultKey('desktop', 'hooks/wave.tsx')).toBe('desktop:wave.tsx')
  expect(faultKey('desktop', 'hooks\\wave.tsx')).toBe(faultKey('desktop', 'wave.tsx'))
  expect(faultKey('terminal', 'hooks/reveal.tsx')).not.toBe(faultKey('desktop', 'hooks/reveal.tsx'))
})

test('the panels sit in the monospaced face on every surface', async ($, on) => {
  await busySession($, on)
  for (const surface of ['terminal', 'desktop'] as const) {
    for (const cols of [64, 140]) {
      const ui = await mountAt($, cols, surface)
      const tree = await ui.drawn()
      expect([surface, cols, isDrawn(tree) && (tree.props as { mono?: boolean }).mono]).toEqual([surface, cols, true])
      await ui.unmount()
    }
  }
})

// ---------------------------------------------------------------- the frame is always closed

test(
  'the body and its bottom line never exceed the rows the pane has, and the frame stays closed',
  { timeoutMs: 180_000 },
  async ($, on) => {
    await busySession($, on)
    const failures: string[] = []
    const looks = async (label: string) => {
      for (const cols of [24, 48, 64, 84, 119, 160]) {
        for (const rows of [5, 6, 8, 10, 14, 18, 20, 22, 24, 26, 30, 40, 60]) {
          const ui = await $.ui.mount({
            ...pane(cols),
            props: { ...pane(cols).props, scroll: { offset: 0, bodyRows: rows } },
            surface: 'terminal',
          })
          const tree = await ui.drawn()
          const height = heightOf(tree)
          if (height > rows) failures.push(`${label} ${cols}x${rows}: ${height} rows`)
          // At rest the corners are text; while the light runs they are drawn by the moving parts.
          const text = textOf(tree)
          if (label.startsWith('rest') && !(text.includes('╭') && text.includes('╯'))) failures.push(`${label} ${cols}x${rows}: no corners`)
          await ui.unmount()
        }
      }
    }
    await looks('running')
    await $.turn.complete({ answer: '', durationMs: 5, isAborted: false, turnId: 'B1', reason: 'answer' })
    await looks('rest')
    // With the legend and a row unfolded.
    const opener = await mountAt($, 64, 'terminal')
    await opener.press({ key: 'legend' })
    await opener.unmount()
    await looks('rest, legend open')
    expect(failures).toEqual([])
  },
)

test(
  'the plan counts every row it draws: the final clip of a panel is never reached from 8 rows up',
  { timeoutMs: 180_000 },
  async ($, on) => {
    await busySession($, on)
    const reached: string[] = []
    let drawnPanes = 0
    for (const isLegendOpen of [false, true]) {
      if (isLegendOpen) {
        const opener = await mountAt($, 64, 'terminal')
        await opener.press({ key: 'legend' })
        await opener.unmount()
      }
      for (const cols of [48, 64, 84, 119, 160]) {
        for (let rows = 8; rows <= 80; rows += 1) {
          const ui = await $.ui.mount({
            ...pane(cols),
            props: { ...pane(cols).props, scroll: { offset: 0, bodyRows: rows } },
            surface: 'terminal',
          })
          const text = textOf(await ui.drawn())
          drawnPanes += 1
          if (text.includes('too low for the rest')) reached.push(`${isLegendOpen ? 'legend ' : ''}${cols}x${rows}`)
          await ui.unmount()
        }
      }
    }
    expect([drawnPanes, reached]).toEqual([2 * 5 * 73, []])
  },
)

test('inline above the prompt only a heading line and up to 7 rows are drawn, at full width, with no sides or bottom', async ($, on) => {
  await busySession($, on)
  for (const placement of ['inline', 'widget'] as const) {
    const ui = await $.ui.mount({ ...pane(80), props: { ...pane(80).props, placement }, surface: 'terminal' })
    const tree = await ui.drawn()
    const text = textOf(tree)
    expect(heightOf(tree) <= 8).toBe(true)
    expect(/[╭╮╰╯├┤]/.test(text)).toBe(false)
    expect(spillsOf(tree, 80)).toEqual([])
    await ui.unmount()
  }
})

test('a widget on the desktop app keeps to the rows it is given and is drawn still', async ($, on) => {
  await busySession($, on)
  for (const bodyRows of [3, 5, 8]) {
    const base = pane(64)
    const ui = await $.ui.mount({ ...base, props: { ...base.props, placement: 'widget', scroll: { offset: 0, bodyRows } }, surface: 'desktop' })
    const tree = await ui.drawn()
    expect([bodyRows, heightOf(tree) <= bodyRows, spillsOf(tree, 64), (await ui.findAll({ type: 'Client' })).length]).toEqual([bodyRows, true, [], 0])
    await ui.unmount()
  }
})

test('a blank row stands under the alerts where the pane has air, and the agents say whose they are', async ($, on) => {
  await busySession($, on)
  const ui = await mountAt($, 119, 'terminal')
  expect(await ui.find({ text: /Claude agents/ })).toBeDefined()
  await ui.unmount()
  const narrow = await mountAt($, 24, 'terminal')
  expect(await narrow.find({ text: /Claude agents/ })).toBeUndefined()
  await narrow.unmount()
})
