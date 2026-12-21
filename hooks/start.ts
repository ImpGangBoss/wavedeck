import type { EngineInterface } from 'claude-code'

import type { OutsideLimit, Snap, TestRun } from '../types'
import type { Config } from './core'
import { otherModels, spanOf } from './limits'
import { openPane } from './pane'
import { FRESH, mergeSnap, readOnce, shownOf, wordOf } from './reader'
import { EMPTY, getDotnet, getMain, getSnap, readDeck, restoreSwitches, updateDotnet, updateSnap } from './store'
import { tr } from './text'
import { parseSnap, trendOf } from './view'

const PERIOD_MS = 3000
const READ_TIMEOUT_MS = 8000
/** Longer than ask_limits.py waits for the tools. */
const ASK_TIMEOUT_MS = 40_000
/** A pane nobody draws needs no readings: they stop this long after its last drawing. */
const IDLE_MS = 15_000

const running = { reader: FRESH, isBusy: false, drawnAt: 0, keptFor: '' }

export const noteDrawn = (at: number) => {
  running.drawnAt = at
}

/** The Python the computer reader found, if it has found one. */
export const knownPython = () => running.reader.name

const readerOptions = (cfg: Config, since: number | null) => [
  ...(cfg.unity ? ['--unity'] : []),
  ...(cfg.codexLogs ? ['--codex-logs', cfg.codexLogs] : []),
  ...(since !== null ? ['--since', String(since)] : []),
]

async function readComputer($: EngineInterface, root: string, cfg: Config, at: number) {
  const { since } = await getMain($)
  const run = (command: string[]) => $.process.run([...command, ...readerOptions(cfg, since)], { timeoutMs: READ_TIMEOUT_MS })
  const reading = await readOnce(run, root, running.reader, at, parseSnap)
  running.reader = reading.reader
  const shown = shownOf(reading.outcome, running.reader.fails)
  const { usage, log } = await readDeck($)
  await updateSnap($, old => {
    const withTrend = (previous: Snap | null, fresh: Snap) => ({
      ...fresh,
      trend: trendOf(previous?.trend, fresh, usage.tokens, at, log),
    })
    return mergeSnap(old, shown, EMPTY, withTrend)
  })
}

/** The last dotnet run of this project, kept from an earlier session. */
async function restoreDotnet($: EngineInterface) {
  const project = (await getSnap($))?.place?.root ?? ''
  if (!project || project === running.keptFor) return
  running.keptFor = project
  const kept = (await $.store.get(`dotnet:${project}`)) as TestRun | undefined
  if (kept && !(await getDotnet($))) await updateDotnet($, () => kept)
}

/** Asks agy for its limits, or no longer; the reply to the person. */
export async function switchGemini($: EngineInterface, isOn: boolean) {
  const root = (await $.process.hookEnv()).CLAUDE_PLUGIN_ROOT ?? ''
  const word = await wordOf(command => $.process.run(command, { timeoutMs: READ_TIMEOUT_MS }), root, 'agy_limits.py', isOn ? 'on' : 'off')
  const replies: Record<string, string> = tr().commands.gemini
  return word === null ? tr().reader.noPython : (replies[word] ?? tr().commands.gemini.failed)
}

/** Asks Codex and agy for their limits now; the reply to the person. The pane has them with its next reading. */
export async function askLimits($: EngineInterface) {
  const root = (await $.process.hookEnv()).CLAUDE_PLUGIN_ROOT ?? ''
  const text = await wordOf(command => $.process.run(command, { timeoutMs: ASK_TIMEOUT_MS }), root, 'ask_limits.py')
  if (text === null) return tr().reader.noPython
  const told = JSON.parse(text) as Record<string, OutsideLimit[] | null>
  const words = tr().commands
  const replies = [['codex', 'Codex'], ['gemini', 'Gemini']].flatMap(([key = '', tool = '']) => {
    const limits = told[key]
    if (limits === undefined) return []
    if (limits === null) return [words.noLimits(tool)]
    const said = (whose: string, some: OutsideLimit[]) =>
      some.length > 0 ? [words.limitsNow(whose, some.map(limit => `${spanOf(limit.minutes)} ${Math.round(limit.pct)}%`))] : []
    return [...said(tool, limits.filter(limit => !limit.isOther)), ...said(otherModels(), limits.filter(limit => limit.isOther))]
  })
  return replies.join(' ') || words.noTools
}

async function tick($: EngineInterface, root: string, cfg: Config) {
  if (running.isBusy || (await $.clock.now()) - running.drawnAt > IDLE_MS) return
  running.isBusy = true
  try {
    await readComputer($, root, cfg, await $.clock.now())
    await restoreDotnet($)
  } finally {
    running.isBusy = false
  }
}

/** What the pane does when a session has started: its command, its seat and its readings. */
export async function afterStart($: EngineInterface, cfg: Config) {
  // No `isInteractive` gate: VS Code and the desktop app run the session through the SDK, with nobody at a prompt and no
  // surface at the start. The command is listed there, an open pane waits undrawn until a surface attaches, and the
  // readings wait for its first drawing; under a plain `-p` run nothing ever attaches, so nothing is drawn or read.
  await $.command.register({
    name: 'wavedeck',
    description: tr().reader.commandDescription,
    argumentHint: '[open|close|reset|font|limits|gemini]',
  })
  await restoreSwitches($).catch(() => undefined)
  if (cfg.openOnStart) void openPane($, cfg.paneColumns).catch(() => undefined)
  const root = (await $.process.hookEnv()).CLAUDE_PLUGIN_ROOT ?? ''
  $.clock.every(PERIOD_MS, () => tick($, root, cfg))
}
