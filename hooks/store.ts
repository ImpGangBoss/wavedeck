import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type {
  AgentCard, Architect, Gate, LogLine, Loop, Main, Open, PastTurn, Receipt, Roster, Snap, Switches, TestRun, Turn, Usage,
} from '../types'
import {
  DEFAULT_ARCHITECT, DEFAULT_GATE, DEFAULT_MAIN, DEFAULT_ROSTER, DEFAULT_TURN, DEFAULT_USAGE,
  listOf, normalizeArchitect, normalizeCard, normalizeGate, normalizeMain, normalizeRoster, normalizeTurn, normalizeUsage,
} from './core'
import { deckOf } from './deck'
import type { Deck } from './deck'

export const CLOSED: Open = { row: null }
export const ALL_ON: Switches = { notifications: true, sound: true }
/** The key the switches are kept under in the plugin's store, for the next session. */
const KEPT_SWITCHES = 'switches'
export const EMPTY: Snap = {
  ram: null, commit: null, cpu: null, threads: 0, gpu: null, disks: [], top: [], place: null, unity: null, codex: null, error: null,
}

const snap = atom({ plugin: 'wavedeck', key: 'snap' } as const, null, { shape: 'snap-3' })
const open = atom({ plugin: 'wavedeck', key: 'open' } as const, CLOSED, { shape: 'open-2' })
const dotnet = atom({ plugin: 'wavedeck', key: 'dotnet' } as const, null, { shape: 'dotnet-1' })
const switches = atom({ plugin: 'wavedeck', key: 'switches' } as const, ALL_ON, { shape: 'switches-1' })

const main = atom({ plugin: 'wavedeck', key: 'main' } as const, DEFAULT_MAIN)
const usage = atom({ plugin: 'wavedeck', key: 'usage' } as const, DEFAULT_USAGE)
const architect = atom({ plugin: 'wavedeck', key: 'architect' } as const, DEFAULT_ARCHITECT)
const gate = atom({ plugin: 'wavedeck', key: 'gate' } as const, DEFAULT_GATE)
const agents = atom({ plugin: 'wavedeck', key: 'agents' } as const, [])
const loops = atom({ plugin: 'wavedeck', key: 'loops' } as const, [])
const log = atom({ plugin: 'wavedeck', key: 'log' } as const, [])
const turn = atom({ plugin: 'wavedeck', key: 'turn' } as const, DEFAULT_TURN)
const receipt = atom({ plugin: 'wavedeck', key: 'receipt' } as const, null)
const turns = atom({ plugin: 'wavedeck', key: 'turns' } as const, [])
const roster = atom({ plugin: 'wavedeck', key: 'roster' } as const, DEFAULT_ROSTER)

// Every read goes through a normaliser, so a half-written value still reads.
export async function getMain($: EngineInterface): Promise<Main> {
  return normalizeMain(await read($, main))
}
export async function getUsage($: EngineInterface): Promise<Usage> {
  return normalizeUsage(await read($, usage))
}
export async function getArchitect($: EngineInterface): Promise<Architect> {
  return normalizeArchitect(await read($, architect))
}
export async function getGate($: EngineInterface): Promise<Gate> {
  return normalizeGate(await read($, gate))
}
export async function getCards($: EngineInterface): Promise<AgentCard[]> {
  return listOf<unknown>(await read($, agents)).map(normalizeCard)
}
export async function getTurn($: EngineInterface): Promise<Turn> {
  return normalizeTurn(await read($, turn))
}
export async function getRoster($: EngineInterface): Promise<Roster> {
  return normalizeRoster(await read($, roster))
}

/** Everything the pane draws from the session. */
export async function readDeck($: EngineInterface): Promise<Deck> {
  const [rawMain, rawUsage, rawGate, rawAgents, rawLoops, rawLog, rawTurn, rawReceipt, rawTurns, rawArchitect] = await Promise.all([
    read($, main), read($, usage), read($, gate), read($, agents), read($, loops), read($, log), read($, turn), read($, receipt),
    read($, turns), read($, architect),
  ])
  return deckOf({
    main: rawMain,
    usage: rawUsage,
    gate: rawGate,
    agents: rawAgents,
    loops: rawLoops,
    log: rawLog,
    turn: rawTurn,
    receipt: rawReceipt,
    turns: rawTurns,
    architect: rawArchitect,
  })
}

// The state library's `update` and `read` take an atom written in the file they are called in, so every write goes through here.
export function updateMain($: EngineInterface, change: (main: Main) => Main) {
  return update($, main, change)
}
export function updateUsage($: EngineInterface, change: (usage: Usage) => Usage) {
  return update($, usage, change)
}
export function updateArchitect($: EngineInterface, change: (architect: Architect) => Architect) {
  return update($, architect, change)
}
export function updateGate($: EngineInterface, change: (gate: Gate) => Gate) {
  return update($, gate, change)
}
export function updateAgents($: EngineInterface, change: (agents: AgentCard[]) => AgentCard[]) {
  return update($, agents, change)
}
export function updateLoops($: EngineInterface, change: (loops: Loop[]) => Loop[]) {
  return update($, loops, change)
}
export function updateLog($: EngineInterface, change: (log: LogLine[]) => LogLine[]) {
  return update($, log, change)
}
export function updateTurn($: EngineInterface, change: (turn: Turn) => Turn) {
  return update($, turn, change)
}
export function updateReceipt($: EngineInterface, change: (receipt: Receipt | null) => Receipt | null) {
  return update($, receipt, change)
}
export function updateTurns($: EngineInterface, change: (turns: PastTurn[]) => PastTurn[]) {
  return update($, turns, change)
}
export function updateRoster($: EngineInterface, change: (roster: Roster) => Roster) {
  return update($, roster, change)
}
export function updateSnap($: EngineInterface, change: (snap: Snap | null) => Snap | null) {
  return update($, snap, change)
}
export function updateOpen($: EngineInterface, change: (open: Open) => Open) {
  return update($, open, change)
}
export function updateDotnet($: EngineInterface, change: (run: TestRun | null) => TestRun | null) {
  return update($, dotnet, change)
}
export async function getSnap($: EngineInterface) {
  return read($, snap)
}
export async function getOpen($: EngineInterface) {
  return read($, open)
}
export async function getDotnet($: EngineInterface) {
  return read($, dotnet)
}

const switchesOf = (stored: unknown): Switches => {
  const value = (typeof stored === 'object' && stored !== null ? stored : {}) as Partial<Switches>
  return { notifications: value.notifications !== false, sound: value.sound !== false }
}

export async function getSwitches($: EngineInterface): Promise<Switches> {
  return switchesOf(await read($, switches))
}

/** A switch flipped on the frame holds for this session and the next ones. */
export async function flipSwitch($: EngineInterface, name: keyof Switches) {
  let flipped = ALL_ON
  await update($, switches, stored => {
    const now = switchesOf(stored)
    flipped = { ...now, [name]: !now[name] }
    return flipped
  })
  // Kept for later sessions where the host has a store; this session's switch has flipped either way.
  await $.store.set(KEPT_SWITCHES, flipped).catch(() => undefined)
}

/** The switches as the person left them in an earlier session. */
export async function restoreSwitches($: EngineInterface) {
  const kept = await $.store.get(KEPT_SWITCHES)
  if (kept !== undefined) await update($, switches, () => switchesOf(kept))
}
