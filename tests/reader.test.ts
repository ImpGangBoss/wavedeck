import { expect, test } from 'claude-code/testing'

import type { Snap } from '../types'
import {
  AGAIN_MS, FRESH, LATE, MAX_FAILS, NO_PYTHON, PYTHON_FLAGS, SILENT, isWindowsRoot, mergeSnap, namesFor, outcomeOf, readOnce, shownOf, wordOf
} from '../hooks/reader'
import type { Ran, Run } from '../hooks/reader'

const EMPTY: Snap = {
  ram: null, commit: null, cpu: null, threads: 0, gpu: null, disks: [], top: [], place: null, unity: null, codex: null, gemini: null, error: null,
}
const GOOD: Snap = { ...EMPTY, cpu: 5 }
const parse = (out: string): Snap | null => (out === 'snap' ? GOOD : null)
const ok: Ran = { exitCode: 0, stdout: 'snap', stderr: '' }
const ROOT = 'C:\\Users\\me\\.claude\\mods\\wavedeck'
const NIX = '/home/me/.claude/mods/wavedeck'

/** A run that answers per program name: a Ran, or null for a program that is missing or too slow. */
const runs = (answers: Record<string, Ran | null>) => {
  const asked: string[] = []
  const flags: string[][] = []
  const run: Run = async command => {
    const program = command.slice(0, -1 - PYTHON_FLAGS.length).join(' ')
    flags.push(command.slice(-1 - PYTHON_FLAGS.length, -1))
    asked.push(program)
    const answer = answers[program]
    if (answer === undefined || answer === null) throw new Error('no program')
    return answer
  }
  return { run, asked, flags }
}

test('a script that switches something is run by the first Python there is, which it is told', async () => {
  const ran: string[][] = []
  const only = (name: string) => async (command: string[]) => {
    ran.push(command)
    if (command[0] !== name) throw new Error('not found')
    return { exitCode: 0, stdout: 'on\r\n', stderr: '' }
  }
  expect(await wordOf(only('py'), 'C:\\plugin', 'agy_limits.py', 'on')).toBe('on')
  expect(ran.map(command => command[0])).toEqual(['python', 'py'])
  expect(ran[1]).toEqual(['py', '-3', '-S', 'C:\\plugin/hooks/agy_limits.py', 'on', 'py -3'])
  expect(await wordOf(only('none'), NIX, 'agy_limits.py', 'on')).toBe(null)
})

test('the platform is read from the plugin root, because hookEnv holds only CLAUDE_ names', () => {
  const roots = [ROOT, 'D:/mods/x', '\\\\server\\share\\x', NIX]
  expect(roots.map(isWindowsRoot)).toEqual([true, true, true, false])
  expect(namesFor(ROOT).map(name => name.join(' '))).toEqual(['python', 'py -3', 'python3'])
  expect(namesFor(NIX).map(name => name.join(' '))).toEqual(['python3', 'python', 'py -3'])
})

test('a stub that exits non-zero is passed over, a crashed script is not', () => {
  expect(outcomeOf({ exitCode: 9009, stdout: '', stderr: 'Python was not found' }, false, parse).kind).toBe('absent')
  const crashed = { exitCode: 1, stdout: '', stderr: 'Traceback (most recent call last):\nValueError: bad' }
  expect(outcomeOf(crashed, false, parse)).toEqual({ kind: 'crash', message: 'ValueError: bad' })
  expect(outcomeOf(ok, false, parse).kind).toBe('ok')
  expect(outcomeOf({ ...ok, stdout: '' }, false, parse).kind).toBe('empty')
  expect([outcomeOf(null, false, parse).kind, outcomeOf(null, true, parse).kind]).toEqual(['absent', 'late'])
})

test('the first name that works is kept, and later readings ask no other', async () => {
  const { run, asked } = runs({ python3: { exitCode: 9009, stdout: '', stderr: 'stub' }, python: ok })
  const first = await readOnce(run, NIX, FRESH, 0, parse)
  expect([first.outcome?.kind, first.reader.name]).toEqual(['ok', ['python']])
  expect(asked).toEqual(['python3', 'python'])
  asked.length = 0
  const again = await readOnce(run, NIX, first.reader, 3000, parse)
  expect([again.outcome?.kind, asked]).toEqual(['ok', ['python']])
})

test('the reader runs without site, before the script', async () => {
  const { run, flags } = runs({ python: ok })
  await readOnce(run, ROOT, FRESH, 0, parse)
  expect(flags).toEqual([['-S']])
})

test('one slow reading keeps the reader and the snap; only the third failure in a row says so', async () => {
  const { run } = runs({ python: ok })
  let state = (await readOnce(run, ROOT, FRESH, 0, parse)).reader
  const slow = runs({ python: null }).run
  const shown: string[] = []
  for (let i = 1; i <= MAX_FAILS; i += 1) {
    const got = await readOnce(slow, ROOT, state, i * 3000, parse)
    state = got.reader
    const result = shownOf(got.outcome, state.fails)
    shown.push(result.kind === 'error' ? result.message : result.kind)
  }
  expect(state.name).toEqual(['python'])
  expect(shown).toEqual(['keep', 'keep', LATE])
  const back = await readOnce(run, ROOT, state, 99_000, parse)
  expect([back.reader.fails, shownOf(back.outcome, back.reader.fails).kind]).toEqual([0, 'snap'])
})

test('a reader that prints nothing or crashes is told after three readings, with its own words', () => {
  expect(shownOf({ kind: 'empty' }, 2).kind).toBe('keep')
  expect(shownOf({ kind: 'empty' }, 3)).toEqual({ kind: 'error', message: SILENT })
  expect(shownOf({ kind: 'crash', message: 'ValueError: bad' }, 3)).toEqual({ kind: 'error', message: 'ValueError: bad' })
})

test('with no Python the snap says so at once, and the names are tried again every minute, not every reading', async () => {
  const { run, asked } = runs({})
  const first = await readOnce(run, ROOT, FRESH, 1000, parse)
  expect(shownOf(first.outcome, first.reader.fails)).toEqual({ kind: 'error', message: NO_PYTHON })
  expect(asked).toEqual(['python', 'py -3', 'python3'])
  asked.length = 0
  const waiting = await readOnce(run, ROOT, first.reader, 4000, parse)
  expect([waiting.outcome, asked]).toEqual([null, []])
  expect(shownOf(null, 0).kind).toBe('keep')
  const later = await readOnce(run, ROOT, first.reader, 1000 + AGAIN_MS, parse)
  expect([later.outcome?.kind, asked.length]).toEqual(['absent', 3])
})

test('a failed reading adds no point to the trend and keeps what was read before', () => {
  let points = 0
  const withTrend = (old: Snap | null, fresh: Snap): Snap => {
    points += 1
    return { ...fresh, trend: { n: (old?.trend?.n ?? 0) + 1, cpu: [], gpu: [], context: [] } }
  }
  let snap = mergeSnap(null, { kind: 'snap', snap: GOOD }, EMPTY, withTrend)
  expect([points, snap?.trend?.n]).toEqual([1, 1])
  snap = mergeSnap(snap, { kind: 'keep' }, EMPTY, withTrend)
  expect([points, snap?.cpu, snap?.error]).toEqual([1, 5, null])
  snap = mergeSnap(snap, { kind: 'error', message: LATE }, EMPTY, withTrend)
  expect([points, snap?.cpu, snap?.error, snap?.trend?.n]).toEqual([1, 5, LATE, 1])
  expect(mergeSnap(null, { kind: 'error', message: NO_PYTHON }, EMPTY, withTrend)).toEqual({ ...EMPTY, error: NO_PYTHON })
  expect(points).toBe(1)
})
