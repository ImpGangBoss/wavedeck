import type { On, RenderElement } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Plugin, TestBody } from 'claude-code/testing'

import {
  COMPACT_TRIES,
  DEFAULT_ARCHITECT,
  DEFAULT_GATE,
  DEFAULT_TURN,
  DEFAULT_USAGE,
  addCard,
  addInput,
  adviceLine,
  afterCall,
  afterCompactRead,
  askCompactAgain,
  applyStep,
  cacheAfter,
  cacheShare,
  claimCompactRead,
  compactWindowOf,
  contextFill,
  describeInput,
  endConsult,
  forgetCompactRead,
  gateSummary,
  handbackOf,
  inputOf,
  limitOf,
  momentOf,
  normalizeCard,
  normalizeGate,
  normalizeLog,
  normalizeMain,
  normalizeUsage,
  parseConfig,
  partsOf,
  promptLine,
  receiptOf,
  recordCheck,
  redact,
  resumeCard,
  settleCheck,
  shorten,
  startConsult,
  stepSpeed,
  stripControl,
  trailAfter,
  trimRecent,
  waitingAfter,
  waitWords,
} from '../hooks/core'
import { statusText } from '../hooks/status'
import { deckOf } from '../hooks/deck'
import type { Deck } from '../hooks/deck'
import type { Check } from '../types'

test('redaction masks credentials before anything is stored', () => {
  expect(redact('curl -H "Authorization: Bearer abc.def.ghi123" x')).not.toContain('abc.def')
  expect(redact('export OPENAI_API_KEY=sk-proj-1234567890abcdef')).not.toContain('1234567890')
  expect(redact('gh auth --token ghp_abcdefghijklmnop')).not.toContain('abcdefghijklmnop')
  expect(redact('psql postgres://bob:hunter2@db/x')).not.toContain('hunter2')
  expect(redact('password=hunter2 ls')).not.toContain('hunter2')
  expect(redact('ls -la src/')).toBe('ls -la src/')
  expect(describeInput('Read', { file_path: 'C:\\Users\\me\\proj\\src\\main.ts' })).toBe('Read → src/main.ts')
})

test('redaction masks quoted values, JSON keys, PEM keys and more token shapes', () => {
  expect(redact('login --password "two words" next')).toBe('login --password ••• next')
  expect(redact("login --token 'a b' next")).not.toContain(' b')
  expect(redact(`curl -d '{"password":"hunter2"}' x`)).not.toContain('hunter2')
  expect(redact(`{"api_key": "abc123def456ghi", "n": 1}`)).toBe(`{"api_key": •••, "n": 1}`)
  expect(redact(`{'token':'s3cr3tvalue'}`)).not.toContain('s3cr3tvalue')
  expect(redact('password=ab,cd next')).toBe('password=••• next')
  expect(redact('secret: p,ss}w0rd')).toBe('secret: •••')
  expect(redact('echo "-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEAsecret\n-----END RSA PRIVATE KEY-----" > k')).toBe('echo "•••" > k')
  expect(redact('-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXk cut off here')).toBe('•••')
  expect(redact('id AKIAIOSFODNN7EXAMPLE x')).toBe('id ••• x')
  expect(redact('id ASIAIOSFODNN7EXAMPLE x')).not.toContain('IOSFODNN7')
  expect(redact('url?k=AIzaSyA1234567890abcdefghijklmnopqrstuv')).not.toContain('1234567890')
  expect(redact('t eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl x')).toBe('t ••• x')
  expect(redact('gh ghu_abcdefghijklmnop ghr_abcdefghijklmnop')).toBe('gh ••• •••')
  expect(redact('gh github_pat_11ABCDEFG0123456789_abcdefXYZ')).not.toContain('0123456789')
  expect(redact('slack xoxb-1234-5678-abcdEFGH')).not.toContain('abcdEFGH')
  expect(redact('jira ATATT3xFfGF0abcdefghijklmnop12345=AB12CD34')).not.toContain('abcdefghij')
  expect(redact('git clone https://bob:p:a$s@host/r.git')).toBe('git clone https://bob:•••@host/r.git')
  expect(redact('s3://reader:wJalrXUtnFEMI/K7MDENG/bPxRfiCY@bucket/x')).toBe('s3://reader:•••@bucket/x')
  expect(redact('two https://u:p1@a and ftp://v:p2@b')).toBe('two https://u:•••@a and ftp://v:•••@b')
  const plain = 'see https://example.com/a:b@c and git+ssh://git@host:repo'
  expect(redact(plain)).toBe(plain)
})

test('redaction stays fast on long runs that would make a pattern quadratic', () => {
  const runs = [
    'a.'.repeat(200_000),
    'eyJ-'.repeat(100_000),
    'a://a:'.repeat(70_000),
    `x://u:${'p/'.repeat(200_000)}`,
    'password="'.repeat(40_000),
    'sk-'.repeat(130_000),
  ]
  for (const run of runs) {
    const startedAt = Date.now()
    redact(run)
    expect(Date.now() - startedAt).toBeLessThan(500)
  }
})

test('text drawn from tools and agents loses its control bytes, and advice its credentials', () => {
  expect(shorten('a\u001b[2Jb\u009bc\u0007d', 20)).toBe('a[2Jbcd')
  expect(shorten('one\ttwo\r\nthree', 20)).toBe('one two three')
  expect(stripControl('x\u001b]0;title\u0007y\nz')).toBe('x]0;titley\nz')
  expect(stripControl('a\r\nb\rc\u000bd\u000ce\tf')).toBe('a\nb\nc d e\tf')
  expect(adviceLine('Use password=hunter2 for the db')).toBe('Use password=••• for the db')
})

const check = (id: string, verdict: Check['verdict'], bucket: Check['bucket'] = 'shell'): Check => ({
  id,
  tool: 'Bash',
  bucket,
  verdict,
  inSubagent: false,
  detail: 'Bash → ls',
  at: 1,
})

test('an ask is settled by the call that follows: cleared if it ran, deny if refused', () => {
  let gate = recordCheck(DEFAULT_GATE, check('a', 'ask'))
  gate = recordCheck(gate, check('b', 'ask'))
  gate = recordCheck(gate, check('c', 'rule', 'file'))
  gate = settleCheck(gate, 'a', true)
  gate = settleCheck(gate, 'b', false)
  gate = settleCheck(gate, 'zzz', true)
  const summary = gateSummary(gate)
  expect([summary.rule, summary.ask, summary.cleared, summary.deny, summary.total]).toEqual([1, 0, 1, 1, 3])
  expect(gate.recent.map(known => known.verdict)).toEqual(['cleared', 'deny', 'rule'])
})

test('the gate tallies a mixed run of verdicts per family', () => {
  let gate = DEFAULT_GATE
  gate = recordCheck(gate, check('r1', 'rule', 'file'))
  gate = recordCheck(gate, check('a1', 'ask', 'shell'))
  gate = recordCheck(gate, check('a2', 'ask', 'shell'))
  gate = recordCheck(gate, check('d1', 'deny', 'other'))
  gate = settleCheck(gate, 'a1', true)
  gate = settleCheck(gate, 'a2', false)
  expect(gate.totals.file).toEqual({ rule: 1, ask: 0, cleared: 0, deny: 0 })
  expect(gate.totals.shell).toEqual({ rule: 0, ask: 0, cleared: 1, deny: 1 })
  expect(gate.totals.other.deny).toBe(1)
  expect(gateSummary(gate)).toEqual({ rule: 1, ask: 0, cleared: 1, deny: 2, total: 4 })
  expect(gateSummary(DEFAULT_GATE).total).toBe(0)
})

test('a gate saved with other keys reads as empty, then records normally', () => {
  const gate = normalizeGate({ file: { allow: 3, ask: 1, deny: 0, cleared: 2 }, shell: null })
  expect(gateSummary(gate).total).toBe(0)
  const next = recordCheck(gate, check('n1', 'rule', 'file'))
  expect(next.totals.file.rule).toBe(1)
  expect(next.recent.length).toBe(1)
})

test('a pending ask is never trimmed out before it settles', () => {
  let gate = recordCheck(DEFAULT_GATE, check('old-ask', 'ask'))
  for (let i = 0; i < 120; i += 1) gate = recordCheck(gate, check(`r${i}`, 'rule', 'file'))
  expect(gate.recent.length).toBe(80)
  expect(gate.recent.some(known => known.id === 'old-ask')).toBe(true)
  gate = settleCheck(gate, 'old-ask', true)
  expect(gateSummary(gate).ask).toBe(0)
  expect(trimRecent([check('a', 'rule'), check('b', 'rule')], 5).length).toBe(2)
})

test('edits count from every loop; errors only from the main loop', () => {
  const turn = { ...DEFAULT_TURN, errorStreak: 1 }
  expect(afterCall(turn, { inSubagent: true, hasFailed: false, isEdit: true }).edits).toBe(1)
  expect(afterCall(turn, { inSubagent: true, hasFailed: true, isEdit: false }).errorStreak).toBe(1)
  expect(afterCall(turn, { inSubagent: false, hasFailed: true, isEdit: false })).toEqual({ ...turn, errorStreak: 2, errors: 1 })
  expect(momentOf(afterCall(DEFAULT_TURN, { inSubagent: true, hasFailed: false, isEdit: true }))).toBe('before done')
  expect(momentOf({ edits: 0, errorStreak: 2 })).toBe('error repeats')
})

test("a card's context is its latest step's whole input; output adds up", () => {
  const model = 'claude-sonnet-5-5'
  const first = { input_tokens: 10, cache_read_input_tokens: 30_000, cache_creation_input_tokens: 2_000, output_tokens: 500 }
  const second = { input_tokens: 5, cache_read_input_tokens: 40_000, output_tokens: 700 }
  let card = normalizeCard({ id: 'x' })
  card = applyStep(card, { model, usage: first, stopReason: 'tool_use' })
  card = applyStep(card, { model, usage: second, stopReason: 'max_tokens' })
  expect([card.ctx, card.out, card.steps, card.lastStop, card.model]).toEqual([40_005, 1200, 2, 'max_tokens', 'claude-sonnet-5-5'])
})

test('a resumed agent runs again on its own card instead of adding a second', () => {
  const finished = {
    ...normalizeCard({ id: 'a', description: 'first', spawnedAt: 5, model: 'claude-sonnet-5-5' }),
    status: 'done' as const,
    endedAt: 100,
    steps: 4,
    out: 900,
  }
  const other = normalizeCard({ id: 'b' })
  const cards = addCard(addCard(addCard([], finished), other), normalizeCard({ id: 'a', description: 'again', spawnedAt: 200 }))
  expect(cards.map(card => `${card.id}:${card.description}`)).toEqual(['a:again', 'b:'])
  const resumed = cards[0]
  expect(resumed && [resumed.status, resumed.endedAt, resumed.steps, resumed.out, resumed.spawnedAt]).toEqual(['running', null, 4, 900, 5])
  expect([resumeCard(finished).status, resumeCard(finished).endedAt]).toEqual(['running', null])
  expect(addCard([finished], normalizeCard({ id: 'a', model: 'claude-opus-5-5' }))[0]?.model).toBe('claude-opus-5-5')
  expect(addCard([finished], normalizeCard({ id: 'a' }))[0]?.model).toBe('claude-sonnet-5-5')
})

test('consults open and close by id', () => {
  let architect = startConsult(DEFAULT_ARCHITECT, { id: 's1', at: 0, moment: 'before a plan', via: 'advisor tool' })
  architect = startConsult(architect, { id: 's1', at: 5, moment: 'before a plan', via: 'again' })
  architect = endConsult(architect, 10, null, 's1')
  architect = startConsult(architect, { id: 's2', at: 90, moment: 'before done', via: 'advisor tool' })
  expect(architect.consults.length).toBe(2)
  expect(architect.consults[0]?.endAt).toBe(10)
  expect(architect.consults[1]?.endAt).toBe(null)
})

test('config is read leniently: bad values fall back to defaults', () => {
  const defaults = parseConfig({})
  const { paneColumns, motion, moments, icons, palette, architectLabel, openOnStart, statusLine } = defaults
  expect([paneColumns, motion, moments, icons, palette, architectLabel, openOnStart, statusLine]).toEqual(
    [66, true, true, 'plain', 'dark', 'ADVISOR', true, true],
  )
  expect(defaults.architect.test('fable-advisor:fable-advisor')).toBe(true)
  const custom = parseConfig({ architectPattern: '([', motion: 'off', icons: 'nerd', palette: 'light' })
  expect(custom.architect.test('advisor')).toBe(true)
  expect([defaults.codexLogs, parseConfig({ codexLogs: 'logs/codex' }).codexLogs]).toEqual(['', 'logs/codex'])
  expect([defaults.unity, parseConfig({ unity: true }).unity]).toEqual([false, true])
  expect([custom.motion, custom.icons, custom.palette]).toEqual([false, 'nerd', 'light'])
  const unknown = parseConfig({ icons: 'emoji', palette: 'pink' })
  expect([unknown.icons, unknown.palette]).toEqual(['plain', 'dark'])
  expect([46.4, 12, Number.NaN, '90'].map(columns => parseConfig({ paneColumns: columns }).paneColumns)).toEqual([46, 40, 66, 66])
})

test('half-written state still reads', () => {
  const line = normalizeLog([{ at: '08:00:00', who: 'jev', text: 'x' }])[0]
  expect(line).toEqual({ at: 0, who: 'jev', text: 'x', agentId: null, kind: 'info' })
  const gate = normalizeGate({ file: { allow: 1 } })
  expect(gate.recent).toEqual([])
  expect(gate.totals.shell.rule).toBe(0)
  expect(normalizeCard({ id: 'a', status: 'done' }).tools).toEqual([])
})

test('text of the log: prompts, hand-backs, advice and the turn receipt', () => {
  expect(promptLine('fix the parser')).toEqual({ who: 'you', text: 'fix the parser' })
  const handback = [
    '<agent-message from="a1940a83d593229d5">',
    '[Subagent hand-back] The text below is the final report. The report follows:',
    '  Add gate tests: redaction edge cases.',
    '  - more',
    '</agent-message>',
  ].join('\n')
  expect(handbackOf(handback)).toEqual({ from: 'a1940a83d593229d5', body: 'Add gate tests: redaction edge cases.' })
  expect(handbackOf('<agent-message from="x">\nPlain report line\n</agent-message>')).toEqual({ from: 'x', body: 'Plain report line' })
  expect(handbackOf('fix the parser')).toBe(null)
  expect(adviceLine('## Ship it after one more gate test.\n- details')).toBe('Ship it after one more gate test.')
  expect(adviceLine('[Subagent hand-back] header\n\n**Fix card overflow first**')).toBe('Fix card overflow first')
  expect(adviceLine('')).toBe('')
  const tagged = promptLine('<agent-message from="a1492260715f3be7b"> [Subagent hand-back]')
  expect(tagged).toEqual({ who: 'engine', text: 'agent message from a1492260' })
  const free = receiptOf({ ...DEFAULT_TURN, costAtStart: 5 }, { durationMs: 1, agentsSince: 0, costNow: 5, reason: 'answer' })
  expect(free.costDelta).toBe(null)
  const spent = { ...DEFAULT_TURN, costAtStart: 1, edits: 2 }
  const paid = receiptOf(spent, { durationMs: 1000, agentsSince: 3, costNow: 1.5, reason: 'answer' })
  expect(paid.costDelta).toBe(0.5)
})

test("a request's speed is its time to the first piece of response, and no output rate", () => {
  expect(stepSpeed(1000, 1800)).toEqual({ ttftMs: 800 })
  expect(stepSpeed(1000, null)).toBe(null)
})

test('a window keeps its reset time', () => {
  const reading = { kind: 'five_hour', percentUsed: 19, resetsAt: '1970-01-01T03:10:00.000Z' }
  expect(limitOf(reading)).toEqual({ kind: 'five_hour', pct: 19, resetsAt: 11_400_000 })
  expect(limitOf({ kind: 'seven_day', percentUsed: 3 }).resetsAt).toBe(null)
  expect(limitOf({ kind: 'spend_limit', percentUsed: 1, resetsAt: 'soon' }).resetsAt).toBe(null)
})

const engine = (on: On, statuses: (string | undefined)[] = []) => {
  const clock = mock.clock(on)
  on('ui.status', (_$, e) => (statuses.push(e.text), { value: undefined }))
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  return clock
}

type Kit = Parameters<TestBody>[0]
/** A pane that draws the stored session as text: the kit's `$` has no state of its own to read. */
const probe: Plugin = {
  name: 'probe',
  register(on) {
    on('ui.render', { component: 'Pane', requestId: 'probe' }, async ($, e) => {
      const { Text } = $.ui.resolve(e)
      const [main, usage, gate, agents, loops, log, turn, receipt, turns, architect] = await Promise.all([
        $.state.get({ plugin: 'wavedeck', key: 'main' } as const),
        $.state.get({ plugin: 'wavedeck', key: 'usage' } as const),
        $.state.get({ plugin: 'wavedeck', key: 'gate' } as const),
        $.state.get({ plugin: 'wavedeck', key: 'agents' } as const),
        $.state.get({ plugin: 'wavedeck', key: 'loops' } as const),
        $.state.get({ plugin: 'wavedeck', key: 'log' } as const),
        $.state.get({ plugin: 'wavedeck', key: 'turn' } as const),
        $.state.get({ plugin: 'wavedeck', key: 'receipt' } as const),
        $.state.get({ plugin: 'wavedeck', key: 'turns' } as const),
        $.state.get({ plugin: 'wavedeck', key: 'architect' } as const),
      ])
      const stored = {
        main: main.value,
        usage: usage.value,
        gate: gate.value,
        agents: agents.value,
        loops: loops.value,
        log: log.value,
        turn: turn.value,
        receipt: receipt.value,
        turns: turns.value,
        architect: architect.value,
      }
      return h(Text, {}, JSON.stringify(stored)) as RenderElement
    })
  },
}
/** The stored session, read through the probe and given the defaults a reader gives it. */
const stored = async ($: Kit): Promise<Deck> => {
  const props = { title: 'probe', isFocused: false, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} }
  const ui = await $.ui.mount({ plugin: 'probe', component: 'Pane', requestId: 'probe', surface: 'terminal', props } as never)
  const text = await ui.find({ type: 'Text' })
  await ui.unmount()
  return deckOf(JSON.parse(text?.text ?? '{}'))
}
/** A test with the probe loaded. */
const hook: typeof test = ((name: string, options: unknown, body?: unknown) => {
  if (typeof options === 'function') return test(name, { plugins: [probe] }, options as TestBody)
  return test(name, { ...(options as object), plugins: [probe] }, body as TestBody)
}) as never

/** The engine's list of agents: an agent is listed once spawned, then its run starts. Returns the start of a run. */
const agentList = (on: On) => {
  const listed: { id: string }[] = []
  on('agent.list', () => ({ value: listed as never }))
  let runs = 0
  return async ($: Kit, id: string, type: string, description: string, model = 'claude-sonnet-5-5') => {
    if (!listed.some(agent => agent.id === id)) {
      listed.push({ id, type, description, model, status: 'running', kind: 'local_agent' } as never)
    }
    await $.turn.start({ text: description, turnId: `run${++runs}`, agentId: id })
  }
}

type ServerUse = { id: string; name: string; startedAt: number; endedAt?: number }
/** Main-loop requests whose responses carry the server tool calls given to each, as the API ran them. */
const consultSteps = ($: Kit, on: On) => {
  let uses: ServerUse[] = []
  on('turn.step', async function* (_$, e) {
    const serverToolUses = uses.map(use => ({ ...use, input: {} }))
    return { turnId: e.turnId, index: 0, answer: '', toolUses: [], serverToolUses, stopReason: 'end_turn' as const, usage: null }
  })
  return async (next: ServerUse[], agentId?: string) => {
    uses = next
    await runStep($, 'S1', 'claude-opus-5-5', agentId)
  }
}

const logOf = async ($: Kit) => (await stored($)).log

const MEASURED_WINDOW = 1_000_000
const measureTokens = ($: Kit, tokens: number, window = MEASURED_WINDOW) =>
  $.session.measure({ context: { window, tokens, percent: tokens / (window / 100) }, rateLimits: [], changed: ['context'] })

const usageReply = (context: { window: number; tokens?: number; breakdown?: never }) => ({
  value: { startedAt: 0, rateLimits: [], context },
})

const stepUsage = (model: string, cacheRead = 0) =>
  ({ input_tokens: 10, output_tokens: 5, cache_read_input_tokens: cacheRead, cache_creation_input_tokens: 0, model })

const answerSteps = (on: On, turnId: string, usage: ReturnType<typeof stepUsage>) =>
  on('turn.step', async function* () {
    return { turnId, index: 0, answer: '', toolUses: [], stopReason: 'end_turn' as const, usage }
  })

const runStep = async ($: Kit, turnId: string, model: string, agentId?: string) => {
  const stream = $.turn.step({ turnId, index: 0, model, messageCount: 1, ...(agentId ? { agentId } : {}) })
  for await (const _ of stream) void _
  await stream.result
}

test('the context gauge measures against a compaction window set below the model window', () => {
  const usage = { ...DEFAULT_USAGE, tokens: 200_000, window: 1_000_000, compactWindow: 400_000 }
  expect(contextFill(usage)).toEqual({ pct: 50, window: 400_000 })
  expect(contextFill({ ...usage, tokens: 100_000 })).toEqual({ pct: 25, window: 400_000 })
  expect(contextFill({ ...usage, compactWindow: null })).toEqual({ pct: 20, window: 1_000_000 })
  expect(contextFill({ ...usage, compactWindow: 1_000_000 })).toEqual({ pct: 20, window: 1_000_000 })
  expect(contextFill({ ...usage, compactWindow: 1_500_000 })).toEqual({ pct: 20, window: 1_000_000 })
  expect(contextFill({ ...usage, compactWindow: 0 })).toEqual({ pct: 20, window: 1_000_000 })
  expect(contextFill({ ...usage, tokens: null })).toEqual({ pct: null, window: 400_000 })
  expect(contextFill(DEFAULT_USAGE)).toEqual({ pct: null, window: 0 })
  expect(contextFill({ ...DEFAULT_USAGE, tokens: 5 }).pct).toBeNull()
})

test('a breakdown names a compaction window only when auto-compaction is on and it is below the model window', () => {
  const enabled = { rawMaxTokens: 400_000, isAutoCompactEnabled: true }
  expect(compactWindowOf(enabled, 1_000_000)).toBe(400_000)
  expect(compactWindowOf({ ...enabled, isAutoCompactEnabled: false }, 1_000_000)).toBeNull()
  expect(compactWindowOf({ ...enabled, rawMaxTokens: 1_000_000 }, 1_000_000)).toBeNull()
  expect(compactWindowOf(enabled, 200_000)).toBeNull()
  expect(compactWindowOf({ ...enabled, rawMaxTokens: 0 }, 1_000_000)).toBeNull()
  expect(compactWindowOf(undefined, 1_000_000)).toBeNull()
  expect(compactWindowOf(null, 1_000_000)).toBeNull()
})

test('a compaction-window read is claimed once per model window, missed reads retried up to a cap, stale ones dropped', () => {
  const breakdown = { rawMaxTokens: 400_000, isAutoCompactEnabled: true }
  const fresh = { ...DEFAULT_USAGE, window: 1_000_000 }
  const first = claimCompactRead(fresh, 1_000_000)
  expect([first.isClaimed, first.usage.compactFor]).toEqual([true, 1_000_000])
  expect(claimCompactRead(first.usage, 1_000_000).isClaimed).toBe(false)
  expect(afterCompactRead(first.usage, 1_000_000, breakdown).compactWindow).toBe(400_000)
  // The model switched while the read ran.
  const switched = claimCompactRead({ ...first.usage, window: 1_000_000 }, 200_000).usage
  expect(afterCompactRead(switched, 1_000_000, breakdown)).toBe(switched)
  let usage = first.usage
  for (let i = 0; i < COMPACT_TRIES; i += 1) {
    const claim = claimCompactRead(usage, 1_000_000)
    expect(claim.isClaimed || i === 0).toBe(true)
    usage = afterCompactRead(claim.isClaimed ? claim.usage : usage, 1_000_000, i % 2 ? null : undefined)
  }
  expect([usage.compactFor, usage.compactMisses, usage.compactWindow]).toEqual([0, COMPACT_TRIES, null])
  expect(claimCompactRead(usage, 1_000_000).isClaimed).toBe(false)
  expect(claimCompactRead(usage, 200_000).isClaimed).toBe(true)
  expect(claimCompactRead(forgetCompactRead({ ...usage, compactWindow: 400_000 }), 1_000_000).isClaimed).toBe(true)
  expect(forgetCompactRead({ ...usage, compactWindow: 400_000 }).compactWindow).toBe(null)
})

test('a reading keeps the fill at which Claude Code compacts, and a missed one keeps the last answer', () => {
  const claimed = claimCompactRead({ ...DEFAULT_USAGE, window: 1_000_000 }, 1_000_000).usage
  const read = { rawMaxTokens: 400_000, isAutoCompactEnabled: true, autoCompactThreshold: 367_000 }
  const known = afterCompactRead(claimed, 1_000_000, read)
  expect([known.compactWindow, known.compactAt]).toEqual([400_000, 367_000])
  expect(afterCompactRead(claimed, 1_000_000, { ...read, isAutoCompactEnabled: false }).compactAt).toBeNull()
  const missed = afterCompactRead(claimCompactRead(askCompactAgain(known), 1_000_000).usage, 1_000_000, null)
  expect([missed.compactWindow, missed.compactAt, missed.compactMisses]).toEqual([400_000, 367_000, 1])
})

/** A session whose `session.usage` answers as a host does: the breakdown only to a call that asks for one. */
const compactHost = (on: On, host: { window: () => number; compact: number | null; isEnabled?: boolean; tokens?: number }) => {
  const asked: (string | undefined)[] = []
  on('session.usage', (_$, e) => {
    asked.push(e.breakdown)
    const window = host.window()
    const breakdown =
      e.breakdown && host.compact !== null
        ? { rawMaxTokens: host.compact, isAutoCompactEnabled: host.isEnabled ?? true, totalTokens: 123, percentage: 99 }
        : undefined
    const context = {
      window,
      ...(host.tokens !== undefined ? { tokens: host.tokens } : {}),
      ...(breakdown ? { breakdown: breakdown as never } : {}),
    }
    return { value: { startedAt: 0, rateLimits: [], context } }
  })
  return asked
}

hook('/clear starts the session fresh: agents, log, gate, turn and receipt are emptied', async ($, on) => {
  engine(on)
  on('session.end', (_$, e) => ({ sessionId: e.sessionId }))
  const startAgent = agentList(on)
  on('tool.check', () => ({ decision: 'allow' }))
  await $.turn.start({ text: 'go', turnId: 'C1' })
  await $.tool.check({ tool: 'Read', input: { file_path: '/a' }, tool_use_id: 'k1' })
  await startAgent($, 'c1', 'Explore', 'look around')
  const before = await stored($)
  expect([before.agents.length, before.log.length > 0, before.gate.recent.length, before.main.isRunning]).toEqual([1, true, 1, true])
  await $.session.end({ reason: 'clear', sessionId: 's' } as never)
  const after = await stored($)
  const cleared = [after.agents, after.log, after.gate.recent, after.main.isRunning, after.turn.startedAt, after.receipt]
  expect(cleared).toEqual([[], [], [], false, 0, null])
})

hook("subagents become cards with the engine's own task, type and model; the log leaves their start to the cards", async ($, on) => {
  engine(on)
  const startAgent = agentList(on)
  await $.turn.start({ text: 'fan out', turnId: 'T1' })
  await startAgent($, 'ag1', 'general-purpose', 'Write the parser tests')
  await startAgent($, 'ag2', 'Explore', 'Map the call sites', 'claude-haiku-5-5')
  const deck = await stored($)
  expect(deck.agents.map(c => [c.id, c.type, c.description, c.model, c.status])).toEqual([
    ['ag1', 'general-purpose', 'Write the parser tests', 'claude-sonnet-5-5', 'running'],
    ['ag2', 'Explore', 'Map the call sites', 'claude-haiku-5-5', 'running'],
  ])
  expect((await logOf($)).filter(l => l.agentId !== null).map(l => [l.text, l.agentId])).toEqual([])
})

hook('a run the engine does not list as an agent makes no card: its steps count it as a loop', async ($, on) => {
  engine(on)
  agentList(on)
  answerSteps(on, 'W1', stepUsage('claude-opus-5-5'))
  await $.turn.start({ text: 'a workflow step', turnId: 'W1', agentId: 'wf1' })
  await runStep($, 'W1', 'claude-opus-5-5', 'wf1')
  const deck = await stored($)
  expect([deck.agents, deck.loops.map(loop => loop.id)]).toEqual([[], ['wf1']])
})

hook("the server-side advisor is read from a response's server tool calls, at the times the API ran it", async ($, on) => {
  const statuses: (string | undefined)[] = []
  engine(on, statuses)
  const respond = consultSteps($, on)
  await $.turn.start({ text: 'plan it', turnId: 'T2' })
  // A response cut short before the result came: the consult stays open.
  await respond([{ id: 'srv1', name: 'advisor', startedAt: 1_000 }])
  const mid = (await stored($)).architect
  expect(mid.consults.map(consult => [consult.id, consult.at, consult.endAt, consult.moment, consult.via])).toEqual([
    ['srv1', 1_000, null, 'before a plan', 'advisor tool'],
  ])
  expect(statuses[statuses.length - 1]).toBe('advisor advising')
  const consultLines = (await logOf($)).filter(line => line.kind === 'consult').map(line => [line.who, line.text])
  expect(consultLines).toEqual([['advisor', 'before a plan · advisor tool']])

  await respond([{ id: 'srv2', name: 'advisor', startedAt: 5_000, endedAt: 9_000 }])
  const after = (await stored($)).architect
  expect(after.consults.map(c => [c.id, c.at, c.endAt])).toEqual([['srv1', 1_000, null], ['srv2', 5_000, 9_000]])
  expect((await logOf($)).some(l => l.kind === 'consult' && l.text === 'advice returned')).toBe(true)
})

hook("a server tool call is a consult once, only on the main loop, and only for the advisor's name", async ($, on) => {
  engine(on)
  const respond = consultSteps($, on)
  await $.turn.start({ text: 'plan it', turnId: 'T5' })
  await respond([{ id: 'web1', name: 'web_search', startedAt: 1_000, endedAt: 2_000 }])
  await respond([{ id: 'sub1', name: 'advisor', startedAt: 1_000, endedAt: 2_000 }], 'agent7')
  expect((await stored($)).architect.consults).toEqual([])
  const advice = { id: 'srvR', name: 'advisor', startedAt: 3_000, endedAt: 4_000 }
  await respond([advice])
  await respond([advice])
  expect((await stored($)).architect.consults.map(c => c.id)).toEqual(['srvR'])
})

hook('the gate fills from checks, masks what it keeps, and counts what is pending', async ($, on) => {
  engine(on)
  on('tool.check', (_$, e) => ({ decision: e.tool === 'Read' ? 'allow' : 'ask' }))
  await $.tool.check({ tool: 'Read', input: { file_path: '/a/b.ts' }, tool_use_id: 'k1' })
  await $.tool.check({ tool: 'Bash', input: { command: 'curl -H "Authorization: Bearer abcdefgh12345" api' }, tool_use_id: 'k2' })
  const { gate } = await stored($)
  expect(gate.recent.map(c => c.verdict)).toEqual(['rule', 'ask'])
  expect(gate.recent[1]?.detail).toContain('Authorization: Bearer •••')
  expect(JSON.stringify(gate)).not.toContain('abcdefgh12345')
  expect(gate.totals.shell).toEqual({ rule: 0, ask: 1, cleared: 0, deny: 0 })
  expect(gate.totals.file).toEqual({ rule: 1, ask: 0, cleared: 0, deny: 0 })
})

hook('a refused check is logged and counted; a pending ask settles when its call runs', async ($, on) => {
  const statuses: (string | undefined)[] = []
  engine(on, statuses)
  on('tool.check', (_$, e) => ({ decision: e.tool_use_id === 'd1' ? 'deny' : 'ask' }))
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  await $.tool.check({ tool: 'Bash', input: { command: 'rm -rf /' }, tool_use_id: 'd1' })
  expect(statuses[statuses.length - 1]).toBe('denied 1')
  expect((await logOf($)).map(l => [l.who, l.kind])).toEqual([['gate', 'error']])
  // The kit raises the call's own check first: it is asked, then the call runs.
  await $.tool.call({ tool: 'Bash', command: 'ls', tool_use_id: 'a1' } as never)
  const totals = (await stored($)).gate.totals.shell
  expect([totals?.ask, totals?.cleared, totals?.deny]).toEqual([0, 1, 1])
})

const labelled = { options: { architectLabel: 'REVIEWER', moments: false } }
hook('config sets the label, and takes the moments out of the log', labelled, async ($, on) => {
  const statuses: (string | undefined)[] = []
  engine(on, statuses)
  const startAgent = agentList(on)
  await $.turn.start({ text: 'review it', turnId: 'T3' })
  await startAgent($, 'r1', 'fable-advisor:fable-advisor', 'final review', 'claude-fable-5-1')
  expect(statuses[statuses.length - 1]).toBe('reviewer advising')
  expect((await logOf($)).filter(l => l.kind === 'consult').map(l => [l.who, l.text])).toEqual([['reviewer', 'consulted · fable-advisor']])
  expect((await stored($)).agents).toEqual([])
})

hook('a consult whose start and result come in one response closes, and its review flag with it', async ($, on) => {
  engine(on)
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  const respond = consultSteps($, on)
  await $.turn.start({ text: 'go', turnId: 'T4' })
  // An edit first, so the consult is inferred as "before done" and sets the review flag.
  await $.tool.call({ tool: 'Edit', file_path: '/x.ts', old_string: 'a', new_string: 'b' } as never)
  await respond([{ id: 'srv9', name: 'advisor', startedAt: 1_000, endedAt: 2_000 }])
  const { architect, turn } = await stored($)
  expect(architect.consults.map(consult => [consult.moment, consult.endAt !== null])).toEqual([['before done', true]])
  expect(turn.isReviewing).toBe(false)
})

hook('with no advisor anywhere, nothing is stored about one and the status line says nothing of it', async ($, on) => {
  const statuses: (string | undefined)[] = []
  engine(on, statuses)
  await $.turn.start({ text: 'hello', turnId: 'N1' })
  await $.turn.complete({ answer: '', durationMs: 5, isAborted: false, turnId: 'N1', reason: 'answer' })
  expect((await stored($)).architect).toEqual({ consults: [], ids: [], seen: [], lastAdvice: '' })
  expect(statuses.every(s => s === undefined || !/advis/.test(s))).toBe(true)
})

hook("a background advisor's advice is read from its hand-back", async ($, on) => {
  engine(on)
  const startAgent = agentList(on)
  await $.turn.start({ text: 'review it', turnId: 'H1' })
  await startAgent($, 'fab1', 'fable-advisor:fable-advisor', 'final review', 'claude-fable-5-1')
  await $.turn.complete({ answer: '', durationMs: 10, isAborted: false, turnId: 'H1', agentId: 'fab1', reason: 'answer' })
  await $.turn.start({
    text: '<agent-message from="fab1">\n[Subagent hand-back] The report follows:\n  Ship it after one more gate test.\n</agent-message>',
    turnId: 'H2',
  })
  expect((await stored($)).architect.lastAdvice).toBe('Ship it after one more gate test.')
  expect((await logOf($)).some(l => l.text === 'advice: Ship it after one more gate test.')).toBe(true)
})

hook('prompts, agent tasks and answers, and advice are stored masked and without control bytes', async ($, on) => {
  engine(on)
  const startAgent = agentList(on)
  await $.turn.start({ text: 'use AKIAIOSFODNN7EXAMPLE now', turnId: 'RD1' })
  await startAgent($, 'rd1', 'general-purpose', 'deploy with AKIAIOSFODNN7EXAMPLF\u001b[2J')
  const finished = { durationMs: 10, isAborted: false, reason: 'answer' as const }
  await $.turn.complete({ ...finished, answer: 'key AKIAIOSFODNN7EXAMPLG done', turnId: 'RD2', agentId: 'rd1' })
  await startAgent($, 'rd2', 'fable-advisor:fable-advisor', 'final review')
  await $.turn.complete({ ...finished, answer: 'Rotate password=hunter2 before shipping.', turnId: 'RD3', agentId: 'rd2' })
  const deck = await stored($)
  expect(deck.agents[0]?.description).toBe('deploy with •••[2J')
  expect(deck.agents[0]?.answer).toBe('key ••• done')
  expect(deck.architect.lastAdvice).toBe('Rotate password=••• before shipping.')
  expect(deck.log.some(l => l.who === 'you' && l.text === 'use ••• now')).toBe(true)
  expect(JSON.stringify(deck)).not.toMatch(/IOSFODNN7|hunter2|\u001b/)
})

hook('each rate-limit window is stored with its reset time', async ($, on) => {
  engine(on)
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  const at = (ms: number) => new Date(ms).toISOString()
  await $.session.measure({
    context: { window: 200_000 },
    rateLimits: [
      { kind: 'five_hour', percentUsed: 19, resetsAt: at(3 * 3_600_000 + 10 * 60_000) },
      { kind: 'seven_day', percentUsed: 3, resetsAt: at(4 * 86_400_000 + 2 * 3_600_000) },
      { kind: 'spend_limit', percentUsed: 1 },
    ],
    changed: ['rateLimits'],
  })
  expect((await stored($)).usage.limits).toEqual([
    { kind: 'five_hour', pct: 19, resetsAt: 11_400_000 },
    { kind: 'seven_day', pct: 3, resetsAt: 4 * 86_400_000 + 2 * 3_600_000 },
    { kind: 'spend_limit', pct: 1, resetsAt: null },
  ])
})

hook("the last request's time to first token is stored, and no tokens per second", async ($, on) => {
  const clock = engine(on)
  on('turn.step', async function* () {
    await clock.sleep(800)
    yield { kind: 'text' as const, index: 0, text: 'hello' }
    await clock.sleep(2000)
    const usage = { ...stepUsage('claude-opus-5-5'), output_tokens: 120 }
    yield { kind: 'stop' as const, stopReason: 'end_turn' as const, usage }
    return { turnId: 'S1', index: 0, answer: 'hello', toolUses: [], stopReason: 'end_turn' as const, usage }
  })
  expect((await stored($)).main.speed).toBe(null)
  const stream = $.turn.step({ turnId: 'S1', index: 0, model: 'claude-opus-5-5', messageCount: 1 })
  const first = stream.next()
  await clock.advance(800)
  expect((await first).value).toEqual({ kind: 'text', index: 0, text: 'hello' })
  const stop = stream.next()
  await clock.advance(2000)
  await stop
  for await (const _ of stream) void _
  await stream.result
  expect((await stored($)).main.speed).toEqual({ ttftMs: 800 })
})

hook('the strip of checks keeps the newest and ends on a refusal', async ($, on) => {
  engine(on)
  on('tool.check', (_$, e) => ({ decision: e.tool_use_id === 'g59' ? 'deny' : 'allow' }))
  for (let i = 0; i < 60; i += 1) await $.tool.check({ tool: 'Bash', input: { command: `ls ${i}` }, tool_use_id: `g${i}` })
  const { gate } = await stored($)
  expect(gate.recent.length).toBe(60)
  expect(gate.recent[59]?.verdict).toBe('deny')
  expect(gate.totals.shell).toEqual({ rule: 59, ask: 0, cleared: 0, deny: 1 })
})

hook('a loop that is no card and no advisor is counted as a loop, and ends with its turn', async ($, on) => {
  engine(on)
  answerSteps(on, 'G1', stepUsage('claude-opus-5-5'))
  await runStep($, 'G1', 'claude-opus-5-5', 'wf1')
  expect((await stored($)).loops.map(l => l.isDone)).toEqual([false])
  expect((await stored($)).agents).toEqual([])
  await $.turn.complete({ answer: '', durationMs: 5, isAborted: false, turnId: 'G1', agentId: 'wf1', reason: 'answer' })
  expect((await stored($)).loops.map(l => l.isDone)).toEqual([true])
})

hook('a finished agent that takes another step (resumed by SendMessage) runs again, in the card and the status line', async ($, on) => {
  mock.clock(on)
  const status: (string | undefined)[] = []
  on('ui.status', (_$, e) => (status.push(e.text), { value: undefined }))
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  const startAgent = agentList(on)
  answerSteps(on, 'R1', stepUsage('claude-sonnet-5-5'))
  const step = () => runStep($, 'R1', 'claude-sonnet-5-5', 'r1')
  await $.turn.start({ text: 'go', turnId: 'T1' })
  await startAgent($, 'r1', 'general-purpose', 'Audit the parser')
  await step()
  await $.turn.complete({ answer: 'ok', durationMs: 10, isAborted: false, turnId: 'R1', agentId: 'r1', reason: 'answer' })
  // An agent at rest is no news for the status line; one at work again is.
  expect(status[status.length - 1] ?? '').not.toMatch(/agents/)
  await step()
  expect(status[status.length - 1]).toMatch(/1 agent running/)
  const [card] = (await stored($)).agents
  expect([card?.status, card?.endedAt, card?.ctx, card?.out, card?.steps]).toEqual(['running', null, 10, 10, 2])
  expect((await logOf($)).filter(l => l.text === 'resumed').length).toBe(1)
})

hook('a window that Claude Code settles after the start is read at the next turn', async ($, on) => {
  mock.clock(on)
  on('ui.status', () => ({ value: undefined }))
  on('session.start', (_$, e) => ({ cwd: e.cwd }))
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  on('command.register', () => ({ value: { command: 'wavedeck' } }))
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  const host = { window: () => 1_000_000, compact: 1_000_000, tokens: 365_000 }
  compactHost(on, host)
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
  expect(contextFill((await stored($)).usage).window).toBe(1_000_000)
  host.compact = 400_000
  await $.turn.start({ text: 'go', turnId: 'T1' })
  await $.session.measure({ context: { window: 1_000_000, tokens: 365_000, percent: 37 }, rateLimits: [], changed: ['context'] })
  expect(contextFill((await stored($)).usage)).toEqual({ pct: 91.25, window: 400_000 })
})

hook('the context is measured against a compaction window, read once per model window', async ($, on) => {
  mock.clock(on)
  let status: string | undefined
  on('ui.status', (_$, e) => {
    status = e.text
    return { value: undefined }
  })
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  let window = 1_000_000
  const asked = compactHost(on, { window: () => window, compact: 400_000 })
  await measureTokens($, 100_000, window)
  await measureTokens($, 150_000, window)
  await measureTokens($, 200_000, window)
  // Never `full`, which would send token-count requests.
  expect(asked.filter(Boolean)).toEqual(['summary'])
  expect(status).toBe('ctx 50%')
  const { usage } = await stored($)
  expect([usage.tokens, usage.window, usage.compactWindow]).toEqual([200_000, 1_000_000, 400_000])
  expect(contextFill(usage)).toEqual({ pct: 50, window: 400_000 })
  window = 200_000
  await measureTokens($, 100_000, window)
  expect(asked.filter(Boolean)).toEqual(['summary', 'summary'])
  expect(contextFill((await stored($)).usage)).toEqual({ pct: 50, window: 200_000 })
})

const keepsModelWindow = (name: string, host: { compact: number | null; isEnabled?: boolean }, asks: number) =>
  hook(name, async ($, on) => {
    mock.clock(on)
    on('ui.status', () => ({ value: undefined }))
    on('session.measure', (_$, e) => ({ changed: e.changed }))
    const asked = compactHost(on, { window: () => 1_000_000, ...host })
    for (const tokens of [50_000, 100_000, 200_000, 250_000, 300_000]) await measureTokens($, tokens)
    expect(asked.filter(Boolean).length).toBe(asks)
    const { usage } = await stored($)
    expect(usage.compactWindow).toBe(null)
    expect(contextFill(usage)).toEqual({ pct: 30, window: 1_000_000 })
  })

keepsModelWindow('a host that gives no breakdown keeps the model window and stops asking after 3 tries', { compact: null }, 3)
keepsModelWindow('with auto-compaction off the gauge keeps the model window and is asked once', { compact: 400_000, isEnabled: false }, 1)

hook('a resumed session reads its compaction window at start, and /clear leaves the reading alone', async ($, on) => {
  mock.clock(on)
  on('ui.status', () => ({ value: undefined }))
  on('session.start', (_$, e) => ({ cwd: e.cwd }))
  on('session.end', (_$, e) => ({ sessionId: e.sessionId }))
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  on('command.register', () => ({ value: { command: 'wavedeck' } }))
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  const asked = compactHost(on, { window: () => 1_000_000, compact: 400_000, tokens: 200_000 })
  await $.session.start({ cwd: '/work', surface: 'terminal', isInteractive: true })
  expect(asked).toEqual([undefined, 'summary'])
  expect(contextFill((await stored($)).usage)).toEqual({ pct: 50, window: 400_000 })
  // The gauge waits for the next measurement after a /clear; the compaction window is not asked again.
  await $.session.end({ reason: 'clear', sessionId: 's' } as never)
  expect((await stored($)).usage.tokens).toBe(null)
  await measureTokens($, 100_000)
  expect(asked).toEqual([undefined, 'summary'])
  expect(contextFill((await stored($)).usage)).toEqual({ pct: 25, window: 400_000 })
})

hook('a compaction-window read that fails is asked again at the next measurement', async ($, on) => {
  mock.clock(on)
  on('ui.status', () => ({ value: undefined }))
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  let reads = 0
  on('session.usage', (_$, e) => {
    if (e.breakdown && ++reads === 1) return { deny: 'not bound yet' }
    const breakdown = e.breakdown ? { rawMaxTokens: 400_000, isAutoCompactEnabled: true } : undefined
    return usageReply({ window: MEASURED_WINDOW, ...(breakdown ? { breakdown: breakdown as never } : {}) })
  })
  await measureTokens($, 100_000)
  expect(contextFill((await stored($)).usage)).toEqual({ pct: 10, window: 1_000_000 })
  await measureTokens($, 200_000)
  await measureTokens($, 300_000)
  expect(reads).toBe(2)
  expect(contextFill((await stored($)).usage)).toEqual({ pct: 75, window: 400_000 })
})

// Under the built-in guard session.compact never reaches user plugins: a request that finds no fill after a
// response came back follows a compaction, counted as an estimate.
const fillHost = ($: Kit, on: On) => {
  engine(on)
  on('session.end', (_$, e) => ({ sessionId: e.sessionId }))
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  let veto: string | undefined
  on('session.compact', (_$, e) => (veto ? { skip: veto } : { messages: e.messages }))
  let fill: number | undefined
  on('session.usage', () => usageReply({ window: MEASURED_WINDOW, ...(fill !== undefined ? { tokens: fill } : {}) }))
  answerSteps(on, 'C1', stepUsage('x', 60_000))
  return {
    /** One model request: the fill Claude Code reports as it goes out, then its response. */
    request: async (tokens: number | undefined, agentId?: string) => {
      fill = tokens
      await runStep($, 'C1', 'claude-opus-5-5', agentId)
    },
    measure: (tokens: number) => measureTokens($, tokens),
    /** Compactions come back skipped with this reason, as a blocking PreCompact hook's do; undefined lets them run. */
    vetoCompactions: (why: string | undefined) => {
      veto = why
    },
    shown: async () => {
      const deck = await stored($)
      return {
        count: deck.usage.compactions,
        isEstimate: deck.usage.isCompactEstimate,
        logged: deck.log.filter(line => line.text.startsWith('context compacted')).map(line => line.text),
      }
    },
  }
}

hook('under the built-in guard a request that finds the context emptied counts an estimated compaction', async ($, on) => {
  const host = fillHost($, on)
  await host.measure(60_000)
  await host.request(undefined)
  await host.request(60_000)
  expect(await host.shown()).toEqual({ count: 0, isEstimate: false, logged: [] })
  await host.request(undefined)
  expect(await host.shown()).toEqual({ count: 1, isEstimate: true, logged: ['context compacted (estimated)'] })
  expect((await stored($)).usage.lastCompactAt).not.toBe(null)
  // A subagent's own window is not the main one.
  await host.request(undefined)
  await host.request(undefined, 'sub1')
  expect((await host.shown()).count).toBe(2)
  await $.session.end({ reason: 'clear', sessionId: 's' } as never)
  await host.request(undefined)
  await host.measure(30_000)
  expect((await host.shown()).count).toBe(2)
  await $.session.end({ reason: 'resume', sessionId: 's' } as never)
  await host.request(undefined)
  expect((await host.shown()).count).toBe(2)
})

hook('once session.compact reaches this mod its count is the real one: estimates before it are dropped, none after', async ($, on) => {
  const host = fillHost($, on)
  await host.measure(60_000)
  await host.request(60_000)
  await host.request(undefined)
  expect((await host.shown()).count).toBe(1)
  await $.session.compact({ trigger: 'auto', messages: [{ role: 'user', text: 'the summary', toolUses: [] }] })
  await host.request(undefined)
  await host.request(60_000)
  await host.request(undefined)
  expect(await host.shown()).toEqual({ count: 1, isEstimate: false, logged: ['context compacted (estimated)', 'context compacted (auto)'] })
})

hook('a compaction that comes back skipped is neither counted nor logged', async ($, on) => {
  const host = fillHost($, on)
  await host.measure(60_000)
  const compact = () => $.session.compact({ trigger: 'manual', messages: [{ role: 'user', text: 'the summary', toolUses: [] }] })
  host.vetoCompactions('a PreCompact hook blocked it')
  await compact()
  expect(await host.shown()).toEqual({ count: 0, isEstimate: false, logged: [] })
  host.vetoCompactions(undefined)
  await compact()
  expect(await host.shown()).toEqual({ count: 1, isEstimate: false, logged: ['context compacted (manual)'] })
})

hook('switching to another model with the same window reads its compaction window afresh', async ($, on) => {
  mock.clock(on)
  on('ui.status', () => ({ value: undefined }))
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  let compact = 400_000
  let reads = 0
  on('session.usage', (_$, e) => {
    if (e.breakdown) reads += 1
    const breakdown = e.breakdown ? { rawMaxTokens: compact, isAutoCompactEnabled: true } : undefined
    return usageReply({ window: MEASURED_WINDOW, ...(breakdown ? { breakdown: breakdown as never } : {}) })
  })
  answerSteps(on, 'M1', stepUsage('x'))
  const step = (model: string) => runStep($, 'M1', model)
  await step('claude-opus-5-5[1m]')
  await measureTokens($, 300_000)
  await step('claude-opus-5-5[1m]')
  await measureTokens($, 360_000)
  expect(reads).toBe(1)
  // Another 1M model whose own autoCompactWindow (modelSettings) is 700k.
  compact = 700_000
  await step('claude-sonnet-5-5[1m]')
  await measureTokens($, 360_000)
  expect(reads).toBe(2)
  const fill = contextFill((await stored($)).usage)
  expect([fill.window, Math.round(fill.pct ?? 0)]).toEqual([700_000, 51])
})

hook('each further run of an agent is logged once as resumed, keeps its card, and "done" times that run alone', async ($, on) => {
  const clock = mock.clock(on)
  on('ui.status', () => ({ value: undefined }))
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  const startAgent = agentList(on)
  answerSteps(on, 'R1', stepUsage('claude-sonnet-5-5'))
  const run = async (durationMs: number) => {
    await startAgent($, 'r1', 'general-purpose', 'Audit the parser')
    await runStep($, 'R1', 'claude-sonnet-5-5', 'r1')
    await clock.advance(durationMs)
    await $.turn.complete({ answer: 'ok', durationMs, isAborted: false, turnId: 'R1', agentId: 'r1', reason: 'answer' })
  }
  const lines = async (text: string) => (await logOf($)).filter(line => line.text === text).length
  await $.turn.start({ text: 'go', turnId: 'T1' })
  await run(60_000)
  expect(await lines('resumed')).toBe(0)
  await clock.advance(30 * 60_000)
  await run(90_000)
  expect(await lines('resumed')).toBe(1)
  await run(30_000)
  expect(await lines('resumed')).toBe(2)
  expect((await stored($)).agents.map(card => [card.id, card.description, card.status])).toEqual([['r1', 'Audit the parser', 'done']])
  expect([await lines('done · 1m00s'), await lines('done · 1m30s'), await lines('done · 30s')]).toEqual([1, 1, 1])
})

hook("a subagent's turn start is its own: no prompt line, and the main turn keeps its count", async ($, on) => {
  engine(on)
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  await $.turn.start({ text: 'refactor it', turnId: 'T1' })
  await $.tool.call({ tool: 'Edit', file_path: '/x.ts', old_string: 'a', new_string: 'b' } as never)
  await $.turn.start({ text: 'Look at the parser again', turnId: 'A1', agentId: 'sub1' })
  await $.turn.complete({ answer: '', durationMs: 1000, isAborted: false, turnId: 'T1', reason: 'answer' })
  const deck = await stored($)
  expect(deck.log.some(l => /Look at the parser again/.test(l.text))).toBe(false)
  expect(deck.log.some(l => l.who === 'you' && l.text === 'refactor it')).toBe(true)
  expect(deck.receipt).toMatchObject({ edits: 1, errors: 0, durationMs: 1000 })
  expect(deck.main.isRunning).toBe(false)
})

hook('a failed edit counts as an error in the turn, a good one as an edit; the log keeps both', async ($, on) => {
  engine(on)
  let fail = true
  on('tool.call', () => ({ result: {}, text: 'x', ...(fail ? { isError: true } : {}) }))
  await $.turn.start({ text: 'go', turnId: 'E1' })
  await $.tool.call({ tool: 'Edit', file_path: '/x.ts', old_string: 'a', new_string: 'b' } as never)
  fail = false
  await $.tool.call({ tool: 'Edit', file_path: '/x.ts', old_string: 'a', new_string: 'c' } as never)
  const turn = (await stored($)).turn
  expect([turn.errors, turn.edits, turn.errorStreak]).toEqual([1, 1, 0])
  expect((await logOf($)).map(l => l.kind)).toEqual(['info', 'error', 'info'])
})

// ---------------------------------------------------------------- waits, limits over time, the context's parts, the cache

test('a wait keeps its start while it goes on, starts anew on another question, and ends when the session works or rests', () => {
  const asked = waitingAfter(null, { status: 'waiting', waitingFor: 'permission prompt' }, 1000)
  expect([
    asked,
    waitingAfter(asked, { status: 'waiting', waitingFor: 'permission prompt' }, 5000),
    waitingAfter(asked, { status: 'waiting', waitingFor: 'input needed' }, 6000),
    waitingAfter(asked, { status: 'busy' }, 7000),
    waitingAfter(asked, { status: 'idle' }, 7000),
    waitingAfter(null, { status: 'waiting' }, 8000),
    waitWords('permission prompt').sentence,
    waitWords('something new').short,
  ]).toEqual([
    { on: 'permission prompt', since: 1000 },
    { on: 'permission prompt', since: 1000 },
    { on: 'input needed', since: 6000 },
    null,
    null,
    { on: 'input needed', since: 8000 },
    'Claude waits for your permission',
    'you',
  ])
})

test("a limit's trail gains a point where its percent moves, forgets the old ones, and starts over in a new window", () => {
  const five = (pct: number) => [{ kind: 'five_hour', pct, resetsAt: null }]
  const first = trailAfter({}, five(10), 0)
  const same = trailAfter(first, five(10), 60_000)
  const moved = trailAfter(same, five(12), 120_000)
  const later = trailAfter(moved, five(13), 100 * 60_000)
  const reset = trailAfter(later, five(1), 101 * 60_000)
  expect([first, same === first || same.five_hour, moved.five_hour, later.five_hour, reset.five_hour]).toEqual([
    { five_hour: [{ at: 0, pct: 10 }] },
    [{ at: 0, pct: 10 }],
    [{ at: 0, pct: 10 }, { at: 120_000, pct: 12 }],
    [{ at: 100 * 60_000, pct: 13 }],
    [{ at: 101 * 60_000, pct: 1 }],
  ])
})

test('the context is filled by its used categories, the biggest first; free space, the reserve and deferred tools are no fill', () => {
  const breakdown = {
    categories: [
      { id: 'system_prompt', name: 'System prompt', tokens: 3000, kind: 'used' },
      { id: 'messages', name: 'Messages', tokens: 120_000, kind: 'used' },
      { name: 'Unknown row', tokens: 500, kind: 'used' },
      { id: 'mcp_tools', name: 'MCP tools', tokens: 0, kind: 'used' },
      { id: 'free_space', name: 'Free space', tokens: 600_000, kind: 'free' },
      { id: 'autocompact_buffer', name: 'Autocompact buffer', tokens: 45_000, kind: 'buffer' },
      { id: 'system_tools_deferred', name: 'System tools (deferred)', tokens: 9000, kind: 'deferred' },
    ],
  }
  expect(partsOf(breakdown).map(part => [part.id, part.tokens])).toEqual([
    ['messages', 120_000],
    ['system_prompt', 3000],
    ['Unknown row', 500],
  ])
  expect([partsOf(null), partsOf({})]).toEqual([[], []])
  const read = afterCompactRead({ ...DEFAULT_USAGE, compactFor: 1_000_000 }, 1_000_000, { rawMaxTokens: 1_000_000, isAutoCompactEnabled: true, ...breakdown })
  expect(read.parts.length).toBe(3)
})

test("input adds up by how the cache served it, an agent's input is its share, and the cache's state is kept", () => {
  const step = { input_tokens: 100, cache_read_input_tokens: 900, cache_creation_input_tokens: 0, output_tokens: 5 }
  const input = addInput(inputOf(step), inputOf({ input_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 1000 }))
  const card = applyStep(applyStep(normalizeCard({}), { model: 'm', usage: step, stopReason: null }), { model: 'm', usage: step, stopReason: null })
  const warm = cacheAfter(DEFAULT_USAGE.cache, { isWarm: true, expiresAt: 5000, ttl: '5m', lastMissCauses: ['ttl_expired_5m'] })
  expect([
    input,
    cacheShare(input),
    cacheShare({ read: 0, written: 0, fresh: 0 }),
    card.sent,
    warm,
    cacheAfter(warm, undefined) === warm,
    cacheAfter(warm, { isWarm: false, ttl: '1h' }).warmUntil,
  ]).toEqual([{ read: 900, written: 1000, fresh: 100 }, 45, null, 2000, { warmUntil: 5000, ttl: '5m', missedFor: ['ttl_expired_5m'] }, true, null])
})

test('state saved before waits, input, trails, parts and the cache existed still reads', () => {
  const usage = normalizeUsage({ pct: 5, limitTrail: { five_hour: 'junk' }, cache: { ttl: '1h' } })
  const main = normalizeMain({ model: 'm', input: { read: 3 }, waiting: 'junk' })
  expect([usage.limitTrail, usage.parts, usage.cache, usage.limitsAt, main.input, main.waiting]).toEqual([
    { five_hour: [] },
    [],
    { warmUntil: null, ttl: '1h', missedFor: [] },
    null,
    { read: 3, written: 0, fresh: 0 },
    null,
  ])
})

test('notify is on for waits by default; off and waits-and-ends are chosen, anything else is the default', () => {
  expect([parseConfig({}).notify, parseConfig({ notify: 'off' }).notify, parseConfig({ notify: 'waiting-and-done' }).notify, parseConfig({ notify: 'loud' }).notify]).toEqual(
    ['waiting', 'off', 'waiting-and-done', 'waiting'],
  )
})

hook('the session state says what the session waits on and since when, and a measurement keeps the trail and the cache', async ($, on) => {
  const clock = engine(on)
  on('session.state', (_$, e) => ({ status: e.status }))
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  await clock.advance(10_000)
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' } as never)
  const waiting = (await stored($)).main.waiting
  await clock.advance(5000)
  await $.session.state({ status: 'busy' } as never)
  const busy = (await stored($)).main.waiting
  await $.session.measure({
    context: { window: 1_000_000, tokens: 1000, percent: 0.1 },
    rateLimits: [{ kind: 'five_hour', percentUsed: 20 }],
    promptCache: { isWarm: true, expiresAt: 400_000, ttl: '5m' },
    changed: ['rateLimits', 'promptCache'],
  } as never)
  const usage = (await stored($)).usage
  expect([waiting, busy, usage.limitTrail.five_hour?.length, usage.cache.warmUntil]).toEqual([
    { on: 'permission prompt', since: 10_000 },
    null,
    1,
    400_000,
  ])
})

hook("each answered request adds its input to the session and the turn, and dates the limits", async ($, on) => {
  const clock = engine(on)
  answerSteps(on, 'T1', stepUsage('claude-opus-5-5', 900))
  await clock.advance(42_000)
  await $.turn.start({ text: 'go', turnId: 'T1' })
  await runStep($, 'T1', 'claude-opus-5-5')
  await runStep($, 'T1', 'claude-opus-5-5')
  const deck = await stored($)
  expect([deck.main.input, deck.turn.input, deck.usage.limitsAt]).toEqual([
    { read: 1800, written: 0, fresh: 20 },
    { read: 1800, written: 0, fresh: 20 },
    42_000,
  ])
})

hook('the tokens of the session are counted by the model that answered, those of agents too', async ($, on) => {
  const clock = engine(on)
  on('turn.step', async function* (_$, e) {
    return { turnId: 'T1', index: 0, answer: '', toolUses: [], stopReason: 'end_turn' as const, usage: stepUsage(e.model, 90) }
  })
  await clock.advance(42_000)
  await $.turn.start({ text: 'go', turnId: 'T1' })
  await clock.advance(5000)
  await runStep($, 'T1', 'claude-opus-5-5')
  await runStep($, 'T1', 'claude-haiku-5-5', 'wf1')
  await runStep($, 'T1', 'claude-opus-5-5')
  const { main } = await stored($)
  expect(main.since).toBe(42_000)
  expect([...main.spent].sort((a, b) => a.model.localeCompare(b.model))).toEqual([
    { model: 'claude-haiku-5-5', sent: 100, cached: 90, out: 5 },
    { model: 'claude-opus-5-5', sent: 200, cached: 180, out: 10 },
  ])
})

hook('a wait that goes on is told once after a while; one answered before then is never told', { options: { notify: 'waiting' } }, async ($, on) => {
  const clock = engine(on)
  const told: string[] = []
  on('session.state', (_$, e) => ({ status: e.status }))
  on('ui.notify', (_$, e) => (told.push(e.text), { value: { isSent: true as const, channel: 'terminal_bell' as const } }))
  await $.session.state({ status: 'waiting', waitingFor: 'input needed' } as never)
  await clock.advance(5000)
  await $.session.state({ status: 'busy' } as never)
  await clock.advance(30_000)
  const early = [...told]
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' } as never)
  await clock.advance(16_000)
  expect([early, told]).toEqual([[], ['Claude waits for your permission']])
})

for (const [surfaces, played] of [
  [['terminal', 'desktop'], 'app'],
  [['terminal'], 'python'],
] as const) {
  hook(`on Windows with ${surfaces.join(' and ')} the chime plays through ${played === 'app' ? 'the desktop app' : 'Python'}`, { options: { notify: 'waiting' } }, async ($, on) => {
    const clock = engine(on)
    const clips: string[] = []
    const runs: string[] = []
    on('session.state', (_$, e) => ({ status: e.status }))
    on('ui.notify', () => ({ value: { isSent: true as const, channel: 'terminal_bell' as const } }))
    on('session.info', () => ({ value: { transcriptPath: '', platform: 'windows' as const, isHosted: false } }) as never)
    on('session.surfaces', () => ({ value: surfaces }) as never)
    on('audio.play', (_$, e) => (clips.push(String((e as { clip?: { asset?: string } }).clip?.asset ?? JSON.stringify(e))), { value: undefined }) as never)
    on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_ROOT: 'C:\\plugin' } }) as never)
    on('process.run', (_$, e) => (runs.push(JSON.stringify(e).includes('chime.py') ? 'chime' : 'other'), { value: { exitCode: 0, stdout: '', stderr: '' } }) as never)
    await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' } as never)
    await clock.advance(16_000)
    expect([clips, runs.includes('chime')]).toEqual(played === 'app' ? [['sounds/waiting.wav'], false] : [[], true])
  })
}

hook('every main turn that ends joins the history of turns, the newest last, and a reset clears it', async ($, on) => {
  const clock = engine(on)
  on('session.end', () => ({ sessionId: 's' }) as never)
  for (const [id, ms] of [['H1', 2000], ['H2', 65_000]] as const) {
    await $.turn.start({ text: 'go', turnId: id })
    await clock.advance(ms)
    await $.turn.complete({ answer: '', durationMs: ms, isAborted: false, turnId: id, reason: 'answer' })
  }
  const kept = (await stored($)).turns.map(turn => [turn.durationMs, turn.reason])
  await $.session.end({ reason: 'clear' } as never)
  expect([kept, (await stored($)).turns]).toEqual([[[2000, 'answer'], [65_000, 'answer']], []])
})

/** The pane at work, whose moving parts report the window's focus as the person leaves it and comes back. */
const paneAtWork = async ($: Kit) => {
  await $.turn.start({ text: 'go', turnId: 'F1' })
  const props = { title: 'Wavedeck', isFocused: false, bodyColumns: 62, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} }
  const ui = await $.ui.mount({ plugin: 'wavedeck', component: 'Pane', requestId: 'wavedeck', surface: 'terminal', props } as never)
  // The kit's drawing has it, though its type leaves it out.
  const window = ui as never as { setWindowFocused: (isFocused: boolean) => Promise<void> }
  return { post: ({ focus }: { focus: boolean }) => window.setWindowFocused(focus) }
}

hook('a wait is not told while the person looks at the window, and is told as they look away', { options: { notify: 'waiting' } }, async ($, on) => {
  const clock = engine(on)
  const told: string[] = []
  on('session.state', (_$, e) => ({ status: e.status }))
  on('ui.notify', (_$, e) => (told.push(e.text), { value: { isSent: true as const, channel: 'terminal_bell' as const } }))
  const ui = await paneAtWork($)
  // The window reports its focus: it was left once and is looked at again.
  await ui.post({ focus: false })
  await ui.post({ focus: true })
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' } as never)
  await clock.advance(30_000)
  const whileLooking = [...told]
  await ui.post({ focus: false })
  await clock.advance(1000)
  await ui.post({ focus: true })
  await ui.post({ focus: false })
  expect([whileLooking, told]).toEqual([[], ['Claude waits for your permission']])
})

hook('a window that never reported losing the focus is no reason to keep quiet', { options: { notify: 'waiting' } }, async ($, on) => {
  const clock = engine(on)
  const told: string[] = []
  on('session.state', (_$, e) => ({ status: e.status }))
  on('ui.notify', (_$, e) => (told.push(e.text), { value: { isSent: true as const, channel: 'terminal_bell' as const } }))
  const ui = await paneAtWork($)
  await ui.post({ focus: true })
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' } as never)
  await clock.advance(16_000)
  expect(told).toEqual(['Claude waits for your permission'])
})

hook('a limit that runs out before its reset at the recent pace is told once; one that lasts never is', { options: { notify: 'waiting' } }, async ($, on) => {
  const clock = engine(on)
  const told: string[] = []
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  on('ui.notify', (_$, e) => (told.push(e.text), { value: { isSent: true as const, channel: 'terminal_bell' as const } }))
  const resetsAt = new Date(4 * 3_600_000).toISOString()
  const weekResets = new Date(6 * 86_400_000).toISOString()
  // 5 hours: 40% to 70% in 20 minutes, at 2 hours to its reset: at that pace it ends in 20 more minutes. The week moves slowly.
  for (const [minutes, five, week] of [[0, 40, 55], [10, 55, 55], [20, 70, 55], [25, 72, 55]] as const) {
    await clock.advance(minutes === 0 ? 2 * 3_600_000 : 5 * 60_000 * (minutes === 25 ? 1 : 2))
    await $.session.measure({
      context: { window: 200_000 },
      rateLimits: [
        { kind: 'five_hour', percentUsed: five, resetsAt },
        { kind: 'seven_day', percentUsed: week, resetsAt: weekResets },
      ],
      changed: ['rateLimits'],
    })
    await clock.advance(10)
  }
  expect([told.length, /5 hours limit runs out about/.test(told[0] ?? ''), told.some(text => /7 days/.test(text))]).toEqual([1, true, false])
})

hook('with notify off nothing is told, however long the wait', { options: { notify: 'off' } }, async ($, on) => {
  const clock = engine(on)
  const told: string[] = []
  on('session.state', (_$, e) => ({ status: e.status }))
  on('ui.notify', (_$, e) => (told.push(e.text), { value: { isSent: true as const, channel: 'terminal_bell' as const } }))
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' } as never)
  await clock.advance(120_000)
  expect(told).toEqual([])
})

// ---------------------------------------------------------------- the status line

test('the status line says the most urgent first: a wait, the context, the limits that matter now, agents at work', () => {
  const now = new Date(2026, 11, 18, 12, 0).getTime()
  const base = {
    main: { waiting: null },
    usage: { ...DEFAULT_USAGE, tokens: 360_000, window: 1_000_000, compactWindow: null, limits: [] },
    cards: [{ status: 'running' }, { status: 'done' }] as { status: 'running' | 'done' }[],
    architect: { consults: [], ids: [], seen: [], lastAdvice: '' },
    gate: DEFAULT_GATE,
    advisor: 'advisor',
  }
  const limits = [
    { kind: 'five_hour', pct: 82.4, resetsAt: now + 150 * 60_000 },
    { kind: 'seven_day', pct: 40, resetsAt: now + 3 * 86_400_000 },
    { kind: 'spend_limit', pct: 64, resetsAt: null },
  ]
  expect([
    statusText({ ...base, main: { waiting: { on: 'permission prompt', since: now } }, usage: { ...base.usage, limits } }, now),
    statusText({ ...base, usage: { ...base.usage, limits: [{ kind: 'five_hour', pct: 20, resetsAt: now + 60_000 }, { kind: 'seven_day', pct: 75, resetsAt: now + 2 * 86_400_000 }] } }, now),
    statusText({ ...base, usage: { ...base.usage, limits: [{ kind: 'five_hour', pct: 90, resetsAt: now - 60_000 }] } }, now),
    statusText({ ...base, usage: { ...DEFAULT_USAGE, limits: [] }, cards: [] }, now),
  ]).toEqual([
    'waits for permission · ctx 36% · 5h 82% till 14:30 · spend 64% · 1 agent running',
    `ctx 36% · 5h 20% · 7d 75% till ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(now + 2 * 86_400_000).getDay()]} 12:00 · 1 agent running`,
    'ctx 36% · 5h 0% · 1 agent running',
    undefined,
  ])
})

hook('a wait on the person and a new reading of the limits reach the status line at once', async ($, on) => {
  const statuses: (string | undefined)[] = []
  engine(on, statuses)
  on('session.state', (_$, e) => ({ status: e.status }))
  on('session.measure', (_$, e) => ({ changed: e.changed }))
  await $.session.state({ status: 'waiting', waitingFor: 'input needed' } as never)
  const waiting = statuses[statuses.length - 1]
  await $.session.state({ status: 'busy' } as never)
  const busy = statuses[statuses.length - 1]
  await $.session.measure({ context: { window: 1_000_000, tokens: 1000, percent: 0.1 }, rateLimits: [{ kind: 'five_hour', percentUsed: 55 }], changed: ['rateLimits'] } as never)
  expect([waiting, busy, statuses[statuses.length - 1]]).toEqual(['waits for an answer', undefined, 'ctx 0% · 5h 55%'])
})
