import type { Line } from './deck'
import { TEXT, LABEL, QUIET, TRACK, CLAUDE, CODEX, COMPUTER, GOOD, ICON, GLYPH, COLORS, lookOf, moon } from './look'
import { sign } from './live'
import { LEAD_WIDTH, NAME_WIDTH, adds, cut, fact, flat, flow, hhmm, mix, padTo, rowsOrNull, seg, widthOf } from './row'
import type { Ink, Item, Row } from './row'
import { cellsOf, skyline } from './bars'

const WIDE_LOG_WIDTH = 80

const whoWidth = (names: string[], width: number) =>
  Math.min(width >= WIDE_LOG_WIDTH ? 22 : 14, 2 + Math.max(4, ...names.map(name => widthOf(name))))

const signOf = (line: Line): [string, Ink] => {
  if (line.kind === 'error') return [ICON.failed, COLORS.bad]
  if (line.kind === 'done') return [ICON.done, GOOD]
  if (line.kind === 'consult') return [ICON.advisor, CLAUDE]
  return line.who === 'you' ? [ICON.you, TEXT] : [ICON.step, QUIET]
}

const whoColor = (who: string): Ink => {
  if (who === 'main') return CLAUDE
  return who === 'you' ? TEXT : LABEL
}

export const logItem = (line: Line, width: number, wanted = whoWidth([line.who], width), times = 1): Item => {
  // In a narrow pane the name leaves, so that the text keeps room.
  const room = width - LEAD_WIDTH - 6
  const who = room < 5 ? 0 : Math.min(wanted, room)
  const key = `log-${line.at}-${line.who}-${line.text.length}`
  const [icon, color] = signOf(line)
  const row: Row = [
    sign(key, icon, color, 'flash'),
    seg(` ${hhmm(line.at)}`.padEnd(LEAD_WIDTH - 1), QUIET),
    ...(who > 0 ? [seg(padTo(cut(line.who, who - 2), who), whoColor(line.who))] : []),
    ...(times > 1 ? [seg(`×${times} `, QUIET)] : []),
    seg(flat(line.text), line.kind === 'error' ? COLORS.bad : QUIET),
  ]
  // The name and the text are there where the row shows them whole.
  return { key, row, more: rowsOrNull([fact('From', line.who), line.text].filter(detail => adds(row, width, [detail]))) }
}

export const logItems = (lines: Line[], width: number): Item[] => {
  const groups = lines.reduce<{ line: Line; times: number }[]>((out, line) => {
    const last = out[out.length - 1]
    if (last && last.line.who === line.who && last.line.text === line.text && last.line.kind === line.kind) {
      last.line = line
      last.times += 1
    } else out.push({ line, times: 1 })
    return out
  }, [])
  const who = whoWidth(
    groups.map(group => group.line.who),
    width,
  )
  return groups.map(group => logItem(group.line, width, who, group.times))
}

const word = (mark: string, color: Ink, text: string): Row => [seg(`${mark} `, color), seg(text, LABEL)]

const barsGroup = (span: string): Row[] => [
  [...cellsOf(GLYPH.square, 40, 5, CLAUDE, 0, 60), seg(' runs out', LABEL)],
  word(GLYPH.mark, QUIET, 'time gone by now'),
  [...cellsOf('━', 60, 5, COMPUTER), seg(' goes up and down', LABEL)],
  [seg('peak 71%', QUIET), seg(' the top of a chart', LABEL)],
  [...skyline([1, 3, 6, 4, 8], 8, () => mix(TRACK, COMPUTER, 0.7)), seg(' the last minutes', LABEL)],
  [seg('──', TRACK), seg('━━', GOOD), seg('─', TRACK), seg(` agent's work${span ? ` in ${span}` : ''}`, LABEL)],
  word('━', GOOD, 'light on it: works now'),
]

const coloursGroup = (hasCodex: boolean): Row[] => [
  word(GLYPH.square, CLAUDE, 'Claude'),
  ...(hasCodex ? [word(GLYPH.square, CODEX, 'Codex')] : []),
  word(GLYPH.square, COMPUTER, 'computer'),
  word(GLYPH.square, GOOD, 'runs or passed'),
  word(GLYPH.square, COLORS.warn, 'high, or waits for you'),
  word(GLYPH.square, COLORS.bad, 'from 90% used, or failed'),
]

const agentsGroup = (hasCodex: boolean): Row[] => [
  word(ICON.running, GOOD, 'running'),
  word(ICON.done, GOOD, 'done'),
  word(ICON.failed, COLORS.bad, 'failed'),
  word(ICON.stopped, QUIET, 'stopped'),
  ...(hasCodex ? [word(ICON.child, TEXT, 'agent of the run above')] : []),
  word('84k', QUIET, 'tokens in its context'),
  [seg('1 background loop', QUIET)],
  [seg('a workflow agent,', LABEL)],
  [seg('a compaction or', LABEL)],
  [seg('a memory run', LABEL)],
]

const checksGroup = (): Row[] => [
  word(GLYPH.square, GOOD, 'allowed by a rule'),
  word(ICON.approved, TEXT, 'approved'),
  word(ICON.pending, COLORS.warn, 'asks you'),
  word(ICON.failed, COLORS.bad, 'denied'),
]

const logGroup = (): Row[] => [
  [...skyline([2, 5, 3, 8], 8, () => mix(TRACK, CLAUDE, 0.8)), seg(' a minute of lines', LABEL)],
  word(ICON.done, GOOD, 'done'),
  word(ICON.failed, COLORS.bad, 'error'),
  word(ICON.advisor, CLAUDE, 'advisor asked'),
  word(ICON.you, TEXT, 'you'),
  word(ICON.step, QUIET, 'a step'),
  word('×8', QUIET, 'the same line again'),
]

const signsGroup = (): Row[] => [
  word(ICON.alert, COLORS.bad, 'needs you'),
  word(`${moon(15)} ${moon(50)} ${moon(100)}`, CLAUDE, 'context fills up'),
  word(ICON.reset, QUIET, 'when the limit starts anew'),
  word(ICON.dirty, TEXT, 'not saved or not committed'),
  word(ICON.changed, QUIET, 'changed files'),
  word(ICON.fresh, QUIET, 'new files'),
  word(ICON.push, QUIET, 'commits to push'),
  word(ICON.pull, QUIET, 'to pull'),
  word(ICON.locked, GOOD, 'asks first'),
  word(ICON.unlocked, COLORS.warn, 'acts without asking'),
  word(ICON.opens, QUIET, 'opens on a click'),
  word(ICON.notifyOn, LABEL, 'tells you when Claude waits'),
  word(ICON.soundOn, LABEL, 'and chimes; a click: off'),
  [seg('by keys ', QUIET), seg('ctrl+x tab', LABEL)],
  [seg('tab', LABEL)],
  [seg('enter', LABEL)],
]

const fontGroup = (): Row[] =>
  lookOf().icons === 'nerd'
    ? [[seg('boxes instead of icons? ', LABEL), seg('/wavedeck font', TEXT)]]
    : [[seg('nicer ones: ', LABEL), seg('/wavedeck font', TEXT)]]

export const legendRows = (width: number, span: string, hasCodex = true): Row[] => {
  const groups: [string, Row[]][] = [
    ['Icons', fontGroup()],
    ['Bars', barsGroup(span)],
    ['Colours', coloursGroup(hasCodex)],
    ['Agents', agentsGroup(hasCodex)],
    ['Allowed', checksGroup()],
    ['Log', logGroup()],
    ['Signs', signsGroup()],
  ]
  return groups.flatMap(([name, parts]) =>
    flow(parts, width - LEAD_WIDTH).map((row, index): Row => [seg(`  ${padTo(index === 0 ? name : '', NAME_WIDTH)}`, QUIET), ...row]),
  )
}
