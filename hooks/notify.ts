import type { EngineInterface, Timer } from 'claude-code'

import type { Main, Usage } from '../types'
import { LONG_WAIT_MS, waitWords } from './core'
import type { Config } from './core'
import { dayTime, limitLabel, limitName, limitNow, runsOutAt } from './limits'
import { isWindowsRoot, namesFor, PYTHON_FLAGS } from './reader'
import { took } from './row'
import { knownPython } from './start'
import { getMain, getSnap, getSwitches } from './store'
import { tr } from './text'

type Cue = 'waiting' | 'done'

/** A turn shorter than this ended while the person was most likely still looking. */
const LONG_TURN_MS = 60_000
const CHIME_TIMEOUT_MS = 5000

let waitTimer: Timer | null = null
/** The wait last told, by when it began: a wait is told once. */
let toldWait: number | null = null
/** The windows already told of, by kind and reset: a window is told of once. */
const toldLimits = new Set<string>()

/**
 * The window's focus as the moving parts of the pane report it. A surface that does not report the focus says it has it,
 * so it is trusted only once a loss of it was seen: until then every wait is told.
 */
const looking = { isReported: false, isFocused: true }
const isLooking = () => looking.isReported && looking.isFocused

async function chime($: EngineInterface, cue: Cue) {
  const asset = `sounds/${cue}.wav`
  const { platform } = await $.session.info()
  // `$.audio.play` has a player on macOS, and where the desktop app shows the session it is handed the clip and plays it
  // itself, near the person even when the session runs elsewhere. A Windows or Linux terminal alone has no player: there a
  // chime of its own plays through Python.
  const surfaces = await Promise.resolve()
    .then(() => $.session.surfaces())
    .catch(() => [] as readonly string[])
  if (platform === 'macos' || surfaces.includes('desktop')) return $.audio.play({ asset })
  const root = (await $.process.hookEnv()).CLAUDE_PLUGIN_ROOT ?? ''
  const names = [knownPython(), ...namesFor(root)].filter(name => name !== null)
  const sound = isWindowsRoot(root) ? `${root}\\sounds\\${cue}.wav` : `${root}/sounds/${cue}.wav`
  for (const name of names) {
    const ran = await $.process
      .run([...name, ...PYTHON_FLAGS, `${root}/hooks/chime.py`, sound], { timeoutMs: CHIME_TIMEOUT_MS })
      .catch(() => null)
    if (ran?.exitCode === 0) return
  }
}

/** Says it the ways the frame's switches leave on, unless the person looks at the window; neither way may fail a hook. */
async function tell($: EngineInterface, text: string, cue: Cue, key: string = cue): Promise<boolean> {
  if (isLooking()) return false
  const [snap, switches] = await Promise.all([getSnap($), getSwitches($)])
  const folder = snap?.place?.folder
  const title = folder ? `Wavedeck · ${folder}` : 'Wavedeck'
  if (switches.notifications) await $.ui.notify(text, { title, key: `wavedeck-${key}` }).catch(() => undefined)
  if (switches.sound) await chime($, cue).catch(() => undefined)
  return true
}

/** Only a wait that is still the same one when the timer fires is told: an answer in between ends it. */
async function stillWaiting($: EngineInterface, since: number) {
  const { waiting } = await getMain($)
  if (waiting?.since !== since || toldWait === since) return
  if (await tell($, waitWords(waiting.on).sentence, 'waiting')) toldWait = since
}

/** A wait that came due while the person looked is told as they look away. */
export async function noteFocus($: EngineInterface, cfg: Config, isFocused: boolean) {
  if (!isFocused) looking.isReported = true
  looking.isFocused = isFocused
  if (isFocused || cfg.notify === 'off') return
  const [{ waiting }, now] = await Promise.all([getMain($), $.clock.now()])
  if (waiting && now - waiting.since >= LONG_WAIT_MS) await stillWaiting($, waiting.since)
}

/** A 5-hour or 7-day window past half used that runs out before it resets, at the pace of its last half hour: told once. */
export async function followLimits($: EngineInterface, cfg: Config, usage: Usage) {
  if (cfg.notify === 'off') return
  const now = await $.clock.now()
  for (const limit of usage.limits) {
    const name = limitName(limit.kind)
    const reading = limitNow(limit, now)
    if ((name !== '5 hours' && name !== '7 days') || !reading.resetsAt) continue
    const key = `${limit.kind}@${reading.resetsAt}`
    const at = runsOutAt(usage.limitTrail[limit.kind] ?? [], reading.pct, reading.resetsAt, now)
    if (at === null || toldLimits.has(key)) continue
    const text = tr().notify.limitRunsOut(limitLabel(name), dayTime(at, now), dayTime(reading.resetsAt, now))
    if (await tell($, text, 'waiting', 'limit')) toldLimits.add(key)
  }
}

/** Every change of the wait starts the count again: a new wait is told after LONG_WAIT_MS, an ended one never. */
export function followWait($: EngineInterface, cfg: Config, waiting: Main['waiting']) {
  waitTimer?.cancel()
  waitTimer = null
  if (cfg.notify === 'off' || !waiting) return
  const { since } = waiting
  waitTimer = $.clock.after(LONG_WAIT_MS, () => void stillWaiting($, since))
}

export async function tellTurnEnd($: EngineInterface, cfg: Config, turn: { durationMs: number; reason: string }) {
  if (cfg.notify !== 'waiting-and-done' || turn.durationMs < LONG_TURN_MS || turn.reason === 'aborted') return
  await tell($, tr().notify.doneAfter(took(turn.durationMs)), 'done')
}
