import type { EngineInterface, Timer } from 'claude-code'

import type { Main } from '../types'
import { LONG_WAIT_MS, waitWords } from './core'
import type { Config } from './core'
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

/** Says it the ways the frame's switches leave on; neither way may fail a hook. */
async function tell($: EngineInterface, text: string, cue: Cue) {
  const [snap, switches] = await Promise.all([getSnap($), getSwitches($)])
  const folder = snap?.place?.folder
  const title = folder ? `Wavedeck · ${folder}` : 'Wavedeck'
  if (switches.notifications) await $.ui.notify(text, { title, key: `wavedeck-${cue}` }).catch(() => undefined)
  if (switches.sound) await chime($, cue).catch(() => undefined)
}

/** Only a wait that is still the same one when the timer fires is told: an answer in between ends it. */
async function stillWaiting($: EngineInterface, since: number) {
  const { waiting } = await getMain($)
  if (waiting?.since !== since) return
  await tell($, waitWords(waiting.on).sentence, 'waiting')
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
