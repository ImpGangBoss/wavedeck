import type { EngineInterface, Hook, On } from 'claude-code'

import type { AgentCard, Check, LogLine, Loop, Main } from '../types'
import {
  DEFAULT_ARCHITECT,
  DEFAULT_GATE,
  DEFAULT_MAIN,
  DEFAULT_TURN,
  EDIT_TOOLS,
  addCard,
  addInput,
  adviceLine,
  afterCall,
  afterCompactHooked,
  afterCompactRead,
  afterFillRead,
  afterResponse,
  applyStep,
  askCompactAgain,
  bucketOf,
  cacheAfter,
  cardTitle,
  claimCompactRead,
  describeInput,
  endConsult,
  fmtDuration,
  forgetCompactRead,
  handbackOf,
  inputOf,
  limitOf,
  listOf,
  momentOf,
  normalizeArchitect,
  normalizeCard,
  normalizeGate,
  normalizeLog,
  normalizeMain,
  normalizeRoster,
  normalizeTurn,
  normalizeTurns,
  normalizeUsage,
  noteTool,
  promptLine,
  receiptOf,
  recordCheck,
  redact,
  resumeCard,
  settleCheck,
  shorten,
  startConsult,
  stepLoop,
  stepSpeed,
  stripControl,
  trailAfter,
  turnsAfter,
  waitingAfter,
} from './core'
import type { Config } from './core'
import { followLimits, followWait, tellTurnEnd } from './notify'
import { afterStart } from './start'
import { statusText } from './status'
import {
  CLOSED, getArchitect, getCards, getGate, getMain, getRoster, getTurn, getUsage,
  updateAgents, updateArchitect, updateGate, updateLoops, updateLog, updateMain, updateOpen, updateReceipt, updateRoster, updateTurn,
  updateTurns, updateUsage,
} from './store'
import { tr } from './text'

type ServerBlock = { type: string; id?: string; name?: string; tool_use_id?: string }
type StepEvent = Parameters<Hook<'turn.step'>>[1]
type StepNext = Parameters<Hook<'turn.step'>>[2]

const MAX_LOG_LINES = 60
const MAX_ARCHITECT_TYPES = 20
const MAX_ARCHITECT_IDS = 40
const MAX_SEEN_BLOCKS = 60
const ADVICE_MAX = 160
const ANSWER_MAX = 400

async function say($: EngineInterface, who: string, text: string, kind: LogLine['kind'] = 'info', agentId: string | null = null) {
  const line: LogLine = { at: await $.clock.now(), who, text, kind, agentId }
  await updateLog($, lines => [...normalizeLog(lines), line].slice(-MAX_LOG_LINES))
}

const advisorName = (cfg: Config) => cfg.architectLabel.toLowerCase()

export async function refreshStatus($: EngineInterface, cfg: Config) {
  if (!cfg.statusLine) return $.ui.status(undefined)
  const [main, usage, architect, gate, cards, now] = await Promise.all([getMain($), getUsage($), getArchitect($), getGate($), getCards($), $.clock.now()])
  $.ui.status(statusText({ main, usage, cards, architect, gate, advisor: advisorName(cfg) }, now))
}

async function whoIs($: EngineInterface, agentId: string | undefined) {
  if (!agentId) return 'main'
  const card = (await getCards($)).find(known => known.id === agentId)
  return card ? shorten(cardTitle(card), 14) : 'agent'
}

const mapCards = ($: EngineInterface, change: (card: AgentCard) => AgentCard) =>
  updateAgents($, cards => listOf<unknown>(cards).map(normalizeCard).map(change))

const dropLoop = ($: EngineInterface, id: string) => updateLoops($, loops => listOf<Loop>(loops).filter(loop => loop.id !== id))

async function noteMode($: EngineInterface, mode: string | undefined) {
  if (mode) await updateMain($, main => ({ ...normalizeMain(main), mode }))
}

export async function resetAll($: EngineInterface) {
  await updateMain($, stored => {
    const main = normalizeMain(stored)
    return { ...DEFAULT_MAIN, model: main.model, mode: main.mode }
  })
  await updateArchitect($, () => DEFAULT_ARCHITECT)
  await updateGate($, () => DEFAULT_GATE)
  await updateAgents($, () => [])
  await updateLoops($, () => [])
  await updateLog($, () => [])
  await updateTurn($, () => DEFAULT_TURN)
  await updateReceipt($, () => null)
  await updateTurns($, () => [])
  await updateOpen($, () => CLOSED)
  // The context gauge waits for the next measurement rather than showing the pre-clear fill.
  await updateUsage($, usage => ({ ...normalizeUsage(usage), pct: null, tokens: null }))
}

/** A `summary` breakdown estimates locally and sends no request; until the host gives one, the gauge stays on the model's window. */
async function readCompactWindow($: EngineInterface, window: number) {
  const reading = await $.session.usage({ breakdown: 'summary' }).catch(() => null)
  await updateUsage($, usage => afterCompactRead(normalizeUsage(usage), window, reading?.context.breakdown))
}

/** Read fresh, not from the last measurement: the receipt subtracts two of these. */
async function costNow($: EngineInterface): Promise<number | null> {
  const usage = await $.session.usage().catch(() => null)
  return usage?.cost?.usd ?? null
}

async function consultStarted($: EngineInterface, cfg: Config, id: string, via: string) {
  const moment = momentOf(await getTurn($))
  const at = await $.clock.now()
  await updateArchitect($, architect => startConsult(normalizeArchitect(architect), { id, at, moment, via }))
  if (moment === 'before done') await updateTurn($, turn => ({ ...normalizeTurn(turn), isReviewing: true }))
  await say($, advisorName(cfg), cfg.moments ? tr().log.consultAt(moment, via) : tr().log.consulted(via), 'consult')
  await refreshStatus($, cfg)
}

async function consultEnded($: EngineInterface, cfg: Config, advice: string | null, id?: string) {
  const at = await $.clock.now()
  const firstLine = advice ? (redact(advice).split('\n').find(line => line.trim()) ?? null) : null
  const text = firstLine ? shorten(firstLine.replace(/^[#>*\s-]+/, ''), ADVICE_MAX) : null
  await updateArchitect($, architect => endConsult(normalizeArchitect(architect), at, text, id))
  await updateTurn($, turn => ({ ...normalizeTurn(turn), isReviewing: false }))
  await say($, advisorName(cfg), text ? tr().log.advice(shorten(text, 60)) : tr().log.adviceReturned, 'consult')
  await refreshStatus($, cfg)
}

async function noteAdvice($: EngineInterface, cfg: Config, advice: string) {
  await updateArchitect($, architect => ({ ...normalizeArchitect(architect), lastAdvice: advice }))
  await say($, advisorName(cfg), tr().log.advice(shorten(advice, 60)), 'consult')
}

async function noteReport($: EngineInterface, cfg: Config, report: string, lastAdvice: string) {
  const advice = adviceLine(report)
  if (advice && advice !== lastAdvice) await noteAdvice($, cfg, advice)
}

async function isArchitectType($: EngineInterface, cfg: Config, type: string) {
  return cfg.architect.test(type) || (await getRoster($)).architectTypes.includes(type)
}

function watchSession(on: On, cfg: Config) {
  on('session.start', async ($, e, next) => {
    // A host without usage (headless, an SDK host, a session not yet bound) just starts without it.
    const live = await $.session.usage().catch(() => null)
    // A resumed session has a fill to draw already, so its compaction window is read now; any other start
    // forgets the last reading (the setting may have changed) for the first measurement to read.
    const resumedWindow = live && live.context.tokens !== undefined && live.context.window > 0 ? live.context.window : 0
    if (live) {
      await updateUsage($, usage => ({
        ...normalizeUsage(usage),
        pct: live.context.percent ?? null,
        tokens: live.context.tokens ?? null,
        window: live.context.window,
        compactFor: resumedWindow,
        compactMisses: 0,
        hasFill: live.context.tokens !== undefined,
        costUsd: live.cost?.usd ?? null,
        limits: live.rateLimits.map(limitOf),
      }))
    }
    await refreshStatus($, cfg)
    const done = await next(e)
    if (resumedWindow > 0) {
      await readCompactWindow($, resumedWindow)
      await refreshStatus($, cfg)
    }
    await afterStart($, cfg)
    return done
  })

  on('session.end', async ($, e, next) => {
    if (e.reason === 'clear') {
      await resetAll($)
      await refreshStatus($, cfg)
    }
    // The process goes on in another conversation, whose first request may find no fill: no compaction.
    if (e.reason === 'clear' || e.reason === 'resume') await updateUsage($, usage => ({ ...normalizeUsage(usage), hasFill: false }))
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    // The compaction window is read once per turn and model window (a breakdown estimates every category each
    // time): claimed in the same write, so no two reads overlap.
    let isClaimed = false
    const now = await $.clock.now()
    const limits = e.rateLimits.map(limitOf)
    await updateUsage($, stored => {
      const claim = claimCompactRead(normalizeUsage(stored), e.context.window)
      isClaimed = claim.isClaimed
      return {
        ...claim.usage,
        pct: e.context.percent ?? null,
        tokens: e.context.tokens ?? null,
        window: e.context.window,
        costUsd: e.cost?.usd ?? null,
        limits,
        limitTrail: trailAfter(claim.usage.limitTrail, limits, now),
        cache: cacheAfter(claim.usage.cache, e.promptCache),
      }
    })
    if (e.changed.includes('context') || e.changed.includes('rateLimits')) await refreshStatus($, cfg)
    // Not awaited: a chime plays for a second, and the measurement must not wait for it.
    if (e.changed.includes('rateLimits')) void getUsage($).then(usage => followLimits($, cfg, usage)).catch(() => undefined)
    const done = await next(e)
    if (isClaimed) {
      await readCompactWindow($, e.context.window)
      await refreshStatus($, cfg)
    }
    return done
  })

  on('session.compact', async ($, e, next) => {
    // Any compaction reaching this hook, a subagent's or a precompute too, means the guard isn't in the way.
    if (!(await getUsage($)).isCompactHooked) await updateUsage($, usage => afterCompactHooked(normalizeUsage(usage)))
    const done = await next(e)
    // A skip is a veto, by a plugin or a blocking PreCompact hook: the conversation stays as it was.
    if (!done.skip && !e.agentId && e.trigger !== 'precompute') {
      const now = await $.clock.now()
      await updateUsage($, stored => {
        const usage = normalizeUsage(stored)
        return { ...usage, compactions: usage.compactions + 1, lastCompactAt: now }
      })
      await say($, 'main', tr().log.compacted(e.trigger))
    }
    return done
  })

  // session.state came with Claude Code 2.1.333. A build that lacks an event refuses a module naming it,
  // but loads one hooking a glob: there this hears only the others, and the pane goes without waits.
  on('session.*', async ($, e, next) => {
    if (next.event !== 'session.state') return next(e)
    const done = await next(e)
    const now = await $.clock.now()
    const state = e as { status: string; waitingFor?: string }
    let waiting: Main['waiting'] = null
    let isChanged = false
    await updateMain($, stored => {
      const main = normalizeMain(stored)
      waiting = waitingAfter(main.waiting, state, now)
      isChanged = waiting !== main.waiting
      return isChanged ? { ...main, waiting } : main
    })
    if (isChanged) {
      followWait($, cfg, waiting)
      await refreshStatus($, cfg)
    }
    return done
  })

  on('classic.UserPromptSubmit', async ($, e, next) => {
    await noteMode($, e.permission_mode)
    return next(e)
  })
}

async function noteMainModel($: EngineInterface, e: StepEvent): Promise<boolean> {
  let isNewModel = false
  await updateMain($, stored => {
    const main = normalizeMain(stored)
    isNewModel = main.model !== '' && main.model !== e.model
    return { ...main, model: e.model, effort: String(e.effort ?? main.effort), steps: main.steps + 1 }
  })
  return isNewModel
}

/**
 * Whether the context has a fill. Under the built-in guard session.compact never runs here, so a request
 * that finds the context emptied after a response came back follows a compaction.
 */
async function followFill($: EngineInterface): Promise<boolean> {
  const [before, live, at] = await Promise.all([getUsage($), $.session.usage().catch(() => null), $.clock.now()])
  if (!live) return before.hasFill
  const hasLiveFill = live.context.tokens !== undefined
  const read = afterFillRead(before, hasLiveFill, at)
  if (read.usage === before) return read.usage.hasFill
  let isCompaction = false
  await updateUsage($, stored => {
    const again = afterFillRead(normalizeUsage(stored), hasLiveFill, at)
    isCompaction = again.isCompaction
    return again.usage
  })
  if (isCompaction) await say($, 'main', tr().log.compactedEstimated)
  return read.usage.hasFill
}

/** One answered request's input, for the session and the turn; its response also carried the limits as of now. */
async function noteInput($: EngineInterface, usage: Parameters<typeof inputOf>[0]) {
  const input = inputOf(usage)
  const now = await $.clock.now()
  await updateMain($, stored => {
    const main = normalizeMain(stored)
    return { ...main, input: addInput(main.input, input) }
  })
  await updateTurn($, stored => {
    const turn = normalizeTurn(stored)
    return { ...turn, input: addInput(turn.input, input) }
  })
  await updateUsage($, usage => ({ ...normalizeUsage(usage), limitsAt: now }))
}

async function* stepOfMain($: EngineInterface, e: StepEvent, next: StepNext) {
  // The model is known when the request starts; a long first request shouldn't read "—".
  if (await noteMainModel($, e)) await updateUsage($, usage => forgetCompactRead(normalizeUsage(usage)))
  const hadFill = await followFill($)
  // Time the response as it passes: its first piece that is neither the engine's envelope nor the stop.
  // One clock read in the stream and nothing stored until it has ended.
  const sentAt = await $.clock.now()
  let firstAt: number | null = null
  const response = next(e)
  for await (const chunk of response) {
    if (firstAt === null && chunk.kind !== 'engine' && chunk.kind !== 'stop') firstAt = await $.clock.now()
    yield chunk
  }
  const result = await response.result
  const speed = result.usage ? stepSpeed(sentAt, firstAt) : null
  if (speed) await updateMain($, main => ({ ...normalizeMain(main), speed }))
  if (result.usage) await noteInput($, result.usage)
  // Marked here, not at the next request: two compactions can come with one response between them.
  if (result.usage && !hadFill) await updateUsage($, usage => afterResponse(normalizeUsage(usage)))
  return result
}

/** A step from an agent whose card finished means it was resumed (SendMessage): it runs again. */
async function resumeFinishedCard($: EngineInterface, cfg: Config, id: string) {
  const card = (await getCards($)).find(known => known.id === id)
  if (!card || card.status === 'running') return
  // Flipped in the write: a resume its agent.spawn already logged is not logged again.
  let isResumed = false
  await mapCards($, known => {
    if (known.id !== id || known.status === 'running') return known
    isResumed = true
    return resumeCard(known)
  })
  if (!isResumed) return
  await say($, await whoIs($, id), tr().log.resumed, 'info', id)
  await refreshStatus($, cfg)
}

async function* stepOfAgent($: EngineInterface, cfg: Config, e: StepEvent, next: StepNext, id: string) {
  await resumeFinishedCard($, cfg, id)
  const result = yield* next(e)
  if (result.usage) await noteInput($, result.usage)
  const [cards, architect] = await Promise.all([getCards($), getArchitect($)])
  if (cards.some(card => card.id === id)) {
    const step = { model: e.model, usage: result.usage, stopReason: result.stopReason }
    await mapCards($, card => (card.id === id ? applyStep(card, step) : card))
    if (result.stopReason === 'max_tokens') await say($, await whoIs($, id), tr().log.hitMaxTokens, 'error', id)
  } else if (!architect.ids.includes(id)) {
    const now = await $.clock.now()
    await updateLoops($, loops => stepLoop(listOf<Loop>(loops), id, now))
  }
  return result
}

/** A background architect's report opens the main turn as text; the SubagentHandback call normally carries it first. */
async function logOpeningText($: EngineInterface, cfg: Config, text: string) {
  const handback = handbackOf(text)
  const architect = handback ? await getArchitect($) : null
  if (handback && architect?.ids.includes(handback.from)) {
    await noteReport($, cfg, handback.body, architect.lastAdvice)
    return
  }
  // Masked before the cut, so a key the cut would split is masked whole.
  const line = promptLine(redact(text))
  await say($, line.who, line.text)
}

async function finishMainTurn($: EngineInterface, cfg: Config, e: { durationMs: number; reason: string }) {
  const [turn, cards, cost] = await Promise.all([getTurn($), getCards($), costNow($)])
  const receipt = receiptOf(turn, {
    durationMs: e.durationMs,
    agentsSince: cards.filter(card => card.spawnedAt >= turn.startedAt).length,
    costNow: cost,
    reason: e.reason,
  })
  await updateReceipt($, () => receipt)
  const now = await $.clock.now()
  await updateTurns($, stored => turnsAfter(normalizeTurns(stored), receipt, now))
  await updateMain($, main => ({ ...normalizeMain(main), isRunning: false }))
  await refreshStatus($, cfg)
  // Not awaited: a chime plays for a second, and the turn's end must not wait for it.
  void tellTurnEnd($, cfg, e).catch(() => undefined)
}

function agentStatusOf(reason: string) {
  if (reason === 'answer') return 'done'
  return reason === 'aborted' ? 'stopped' : 'failed'
}

async function finishAgentTurn(
  $: EngineInterface,
  cfg: Config,
  id: string,
  e: { durationMs: number; reason: string; answer: string },
) {
  const now = await $.clock.now()
  const cards = await getCards($)
  if (!cards.some(card => card.id === id)) {
    const finish = (loop: Loop) => (loop.id === id ? { ...loop, isDone: true, lastAt: now } : loop)
    await updateLoops($, loops => listOf<Loop>(loops).map(finish))
    return refreshStatus($, cfg)
  }
  const status = agentStatusOf(e.reason)
  await mapCards($, card => (card.id === id ? { ...card, status, endedAt: now, answer: shorten(redact(e.answer), ANSWER_MAX) } : card))
  // This run's own length: a resumed agent's card clock also spans the idle time between runs.
  const words = tr().log
  const text = status === 'done' ? words.done(fmtDuration(e.durationMs)) : status === 'stopped' ? words.stopped : words.failed
  await say($, await whoIs($, id), text, status === 'done' ? 'done' : 'error', id)
  await refreshStatus($, cfg)
}

function watchTurns(on: On, cfg: Config) {
  on('turn.start', async ($, e, next) => {
    // A subagent's turn (its spawn, or a resume by SendMessage) is its card's, not the main turn's.
    if (e.agentId !== undefined) return next(e)
    const [now, cost] = await Promise.all([$.clock.now(), costNow($)])
    await updateTurn($, () => ({ ...DEFAULT_TURN, startedAt: now, costAtStart: cost }))
    await updateMain($, main => ({ ...normalizeMain(main), isRunning: true }))
    await updateUsage($, usage => askCompactAgain(normalizeUsage(usage)))
    if (e.text) await logOpeningText($, cfg, e.text)
    return next(e)
  })

  on('turn.step', async function* ($, e, next) {
    if (!e.agentId) return yield* stepOfMain($, e, next)
    return yield* stepOfAgent($, cfg, e, next, e.agentId)
  })

  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    if (!e.agentId) {
      await finishMainTurn($, cfg, e)
      return done
    }
    if ((await getArchitect($)).ids.includes(e.agentId)) {
      await consultEnded($, cfg, e.answer, e.agentId)
      return done
    }
    await finishAgentTurn($, cfg, e.agentId, e)
    return done
  })
}

/** An ask settled by this call is written, and redrawn by the caller; any other call writes nothing. */
async function settleAsk($: EngineInterface, id: string, didRun: boolean): Promise<boolean> {
  const gate = await getGate($)
  if (settleCheck(gate, id, didRun) === gate) return false
  await updateGate($, stored => settleCheck(normalizeGate(stored), id, didRun))
  return true
}

/** A background agent hands its report back through this tool; an architect's report is its advice. */
async function adoptHandback($: EngineInterface, cfg: Config, agentId: string | undefined, message: unknown) {
  if (!agentId || typeof message !== 'string') return
  const architect = await getArchitect($)
  if (architect.ids.includes(agentId)) await noteReport($, cfg, message, architect.lastAdvice)
}

/** The log keeps what is worth a glance: refusals, errors and edits; the rest is on the cards. */
function callLine(text: string, outcome: { didRun: boolean; hasFailed: boolean; isEdit: boolean }) {
  if (!outcome.didRun) return { text: tr().log.callDenied(text), kind: 'error' as const }
  if (outcome.hasFailed) return { text: `${text}  ✗`, kind: 'error' as const }
  return outcome.isEdit ? { text, kind: 'info' as const } : null
}

function watchTools(on: On, cfg: Config) {
  // tool.check carries no loop id; the tool.call around it does, keyed by the call's id.
  const callLoop = new Map<string, string | null>()

  on('tool.check', async ($, e, next) => {
    const verdict = await next(e)
    if (!e.tool_use_id) return verdict
    const check: Check = {
      id: e.tool_use_id,
      tool: e.tool,
      bucket: bucketOf(e.tool),
      verdict: verdict.decision === 'allow' ? 'rule' : verdict.decision,
      inSubagent: Boolean(callLoop.get(e.tool_use_id)),
      detail: shorten(describeInput(e.tool, e.input), 90),
      at: await $.clock.now(),
    }
    await updateGate($, gate => recordCheck(normalizeGate(gate), check))
    // The status line updates when the call settles; only a refusal ends here.
    if (verdict.decision === 'deny') {
      await say($, 'gate', tr().log.deniedByRule(check.detail), 'error')
      await refreshStatus($, cfg)
    }
    return verdict
  })

  on('tool.call', async ($, e, next) => {
    callLoop.set(e.tool_use_id, e.agentId ?? null)
    const ran = await next(e).finally(() => callLoop.delete(e.tool_use_id))
    const didRun = ran.deny === undefined
    const isSettled = await settleAsk($, e.tool_use_id, didRun)
    if (String(e.tool) === 'SubagentHandback') {
      await adoptHandback($, cfg, e.agentId, (e as unknown as { message?: unknown }).message)
      return ran
    }
    if (e.tool === 'Agent') {
      if (isSettled) await refreshStatus($, cfg)
      return ran
    }
    const hasFailed = didRun && ran.isError === true
    const isEdit = !hasFailed && didRun && EDIT_TOOLS.has(e.tool)
    const inMain = !e.agentId
    if (isEdit || hasFailed || (inMain && (await getTurn($)).errorStreak > 0)) {
      await updateTurn($, turn => afterCall(normalizeTurn(turn), { inSubagent: !inMain, hasFailed, isEdit }))
    }
    const text = shorten(describeInput(e.tool, e), 64)
    if (e.agentId) {
      const id = e.agentId
      await mapCards($, card => (card.id === id ? noteTool(card, { tool: e.tool, text, isError: hasFailed || !didRun }) : card))
    }
    const line = callLine(text, { didRun, hasFailed, isEdit })
    if (line) await say($, await whoIs($, e.agentId), line.text, line.kind, e.agentId ?? null)
    if (isSettled || !didRun) await refreshStatus($, cfg)
    return ran
  })
}

function watchAgents(on: On, cfg: Config) {
  on('agent.offer', async ($, e, next) => {
    const offered = await next(e)
    if (cfg.architect.test(e.agent) || (cfg.matchDescriptions && cfg.architect.test(e.description))) {
      await updateRoster($, stored => {
        const roster = normalizeRoster(stored)
        if (roster.architectTypes.includes(e.agent)) return roster
        return { architectTypes: [...roster.architectTypes, e.agent].slice(-MAX_ARCHITECT_TYPES) }
      })
    }
    return offered
  })

  on('agent.spawn', async ($, e, next) => {
    const started = await next(e)
    if (!e.parentAgentId) await noteMode($, e.permissionMode)
    if (started.deny !== undefined || !started.agentId) return started
    const id = started.agentId
    await dropLoop($, id)
    if (await isArchitectType($, cfg, e.subagentType)) {
      await updateArchitect($, stored => {
        const architect = normalizeArchitect(stored)
        return { ...architect, ids: [...architect.ids, id].slice(-MAX_ARCHITECT_IDS) }
      })
      await consultStarted($, cfg, id, e.subagentType.split(':').pop() ?? 'agent')
      return started
    }
    const card: AgentCard = {
      ...normalizeCard({}),
      id,
      type: e.name ?? e.subagentType,
      model: started.model,
      // Kept whole for the expanded card, so masked and cleaned here rather than by a cut.
      description: stripControl(redact(e.description ?? '')),
      spawnedAt: await $.clock.now(),
    }
    // Decided in the write: a resume whose first step already put its card back to running is not logged again.
    let isResumed = false
    await updateAgents($, stored => {
      const cards = listOf<unknown>(stored).map(normalizeCard)
      const known = cards.find(existing => existing.id === id)
      isResumed = known !== undefined && known.status !== 'running'
      return addCard(cards, card)
    })
    // A new agent is in the agents' section; the log keeps that one came back.
    if (isResumed) await say($, shorten(cardTitle(card), 12), tr().log.resumed, 'info', id)
    await refreshStatus($, cfg)
    return started
  })
}

/** Consults an architect opened (or closed) as a server-side tool, which shows only in the assistant's rows and never reaches tool.call. */
async function followServerConsults($: EngineInterface, cfg: Config, blocks: readonly ServerBlock[]) {
  const architect = await getArchitect($)
  // Consults this row opened: their result may be in the same row, after the stale read above.
  const opened = new Set<string>()
  for (const block of blocks) {
    if (block.type === 'server_tool_use' && block.name && block.id && cfg.architect.test(block.name)) {
      if (architect.seen.includes(block.id)) continue
      const id = block.id
      await updateArchitect($, stored => {
        const current = normalizeArchitect(stored)
        return { ...current, seen: [...current.seen, id].slice(-MAX_SEEN_BLOCKS) }
      })
      opened.add(id)
      await consultStarted($, cfg, id, tr().log.viaTool(block.name))
    } else if (block.type.endsWith('_tool_result') && block.tool_use_id) {
      const id = block.tool_use_id
      const isOpen = opened.has(id) || (await getArchitect($)).consults.some(consult => consult.id === id && consult.endAt === null)
      if (isOpen) await consultEnded($, cfg, null, id)
    }
  }
}

function watchAdvisor(on: On, cfg: Config) {
  // Only response rows carry them. A managed plugin may pass user plugins over on other doors.
  on('session.append', { door: 'response' }, async ($, e, next) => {
    if (!e.agentId && e.message.type === 'assistant') {
      await followServerConsults($, cfg, e.message.content as unknown as readonly ServerBlock[])
    }
    return next(e)
  })
}

/** The data hooks: every one passes its event on, and what the pane draws is only what they store. */
export function collect(on: On, cfg: Config) {
  watchSession(on, cfg)
  watchAgents(on, cfg)
  watchTurns(on, cfg)
  watchTools(on, cfg)
  watchAdvisor(on, cfg)
}
