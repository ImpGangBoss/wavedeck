import type { EngineInterface } from 'claude-code'

import type { Snap, TestRun } from '../types'
import type { Config } from './core'
import { openPane } from './pane'
import { FRESH, mergeSnap, readOnce, shownOf } from './reader'
import { EMPTY, getDotnet, getSnap, readDeck, restoreSwitches, updateDotnet, updateSnap } from './store'
import { parseSnap, trendOf } from './view'

const PERIOD_MS = 3000
const READ_TIMEOUT_MS = 8000
/** A pane nobody draws needs no readings: they stop this long after its last drawing. */
const IDLE_MS = 15_000

const running = { reader: FRESH, isBusy: false, drawnAt: 0, keptFor: '' }

export const noteDrawn = (at: number) => {
  running.drawnAt = at
}

/** The Python the computer reader found, if it has found one. */
export const knownPython = () => running.reader.name

const readerOptions = (cfg: Config) => [...(cfg.unity ? ['--unity'] : []), ...(cfg.codexLogs ? ['--codex-logs', cfg.codexLogs] : [])]

async function readComputer($: EngineInterface, root: string, cfg: Config, at: number) {
  const run = (command: string[]) => $.process.run([...command, ...readerOptions(cfg)], { timeoutMs: READ_TIMEOUT_MS })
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
    description: 'Wavedeck, the live dashboard: open, close, reset, or help with the icon font',
    argumentHint: '[open|close|reset|font]',
  })
  await restoreSwitches($).catch(() => undefined)
  if (cfg.openOnStart) void openPane($, cfg.paneColumns).catch(() => undefined)
  const root = (await $.process.hookEnv()).CLAUDE_PLUGIN_ROOT ?? ''
  $.clock.every(PERIOD_MS, () => tick($, root, cfg))
}
