import type { Line } from './deck'
import { TEXT, LABEL, QUIET, TRACK, CLAUDE, CODEX, COMPUTER, GOOD, ICON, GLYPH, COLORS, lookOf, moon } from './look'
import { sign } from './live'
import { LEAD_WIDTH, NAME_WIDTH, adds, cut, fact, flat, flow, hhmm, mix, padTo, rowsOrNull, seg, widthOf } from './row'
import type { Ink, Item, Row } from './row'
import { cellsOf, skyline } from './bars'
import { tr } from './text'

const WIDE_LOG_WIDTH = 80

/** Who wrote a line, in the pane's language: the ids stay as they are stored, an agent's name as it came. */
const whoName = (who: string) => tr().log.who[who] ?? who

const whoWidth = (names: string[], width: number) =>
  Math.min(width >= WIDE_LOG_WIDTH ? 22 : 14, 2 + Math.max(4, ...names.map(name => widthOf(whoName(name)))))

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

/** `isRepeat`: the row above has the same minute and the same writer, so this one leaves them blank: the eye reads the change. */
export const logItem = (line: Line, width: number, wanted = whoWidth([line.who], width), times = 1, isRepeat = false): Item => {
  // In a narrow pane the name leaves, so that the text keeps room.
  const room = width - LEAD_WIDTH - 6
  const who = room < 5 ? 0 : Math.min(wanted, room)
  const key = `log-${line.at}-${line.who}-${line.text.length}`
  const [icon, color] = signOf(line)
  const row: Row = [
    sign(key, icon, color, 'flash'),
    seg(isRepeat ? ' '.repeat(LEAD_WIDTH - 1) : ` ${hhmm(line.at)}`.padEnd(LEAD_WIDTH - 1), QUIET),
    ...(who > 0 ? [seg(isRepeat ? ' '.repeat(who) : padTo(cut(whoName(line.who), who - 2), who), whoColor(line.who))] : []),
    ...(times > 1 ? [seg(`×${times} `, QUIET)] : []),
    seg(flat(line.text), line.kind === 'error' ? COLORS.bad : QUIET),
  ]
  // The name and the text are there where the row shows them whole.
  // A repeat names its writer in the row above: its details are only its text, where the row cuts it.
  const from = isRepeat ? [] : [fact(tr().legend.from, whoName(line.who))]
  return { key, row, more: rowsOrNull([...from, line.text].filter(detail => adds(row, width, [detail]))) }
}

/** A log row, and for a repeat the same row with its time and writer: what it shows when it is the first row in sight. */
export type LogItem = Item & { whole?: Item }

/** The newest `count` rows of the log: the first of them names its time and writer, as the row above it is out of sight. */
export const lastLogRows = (entries: LogItem[], count: number): Item[] =>
  entries.slice(-count).map((item, index) => (index === 0 && item.whole ? item.whole : item))

export const logItems = (lines: Line[], width: number): LogItem[] => {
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
  return groups.map((group, index) => {
    const above = groups[index - 1]?.line
    const isRepeat = above !== undefined && above.who === group.line.who && hhmm(above.at) === hhmm(group.line.at)
    const item = logItem(group.line, width, who, group.times, isRepeat)
    return isRepeat ? { ...item, whole: logItem(group.line, width, who, group.times) } : item
  })
}

const word = (mark: string, color: Ink, text: string): Row => [seg(`${mark} `, color), seg(text, LABEL)]

const barsGroup = (span: string): Row[] => {
  const words = tr().legend
  return [
    [...cellsOf(GLYPH.square, 40, 5, CLAUDE, 0, 60), seg(` ${words.runsOut}`, LABEL)],
    word(GLYPH.mark, QUIET, words.timeGoneBy),
    [...cellsOf('━', 60, 5, COMPUTER), seg(` ${words.upAndDown}`, LABEL)],
    [seg(words.peak(71), QUIET), seg(` ${words.chartTop}`, LABEL)],
    [...skyline([1, 3, 6, 4, 8], 8, () => mix(TRACK, COMPUTER, 0.7)), seg(` ${words.lastMinutes}`, LABEL)],
    [seg('──', TRACK), seg('━━', GOOD), seg('─', TRACK), seg(` ${span ? words.agentsWorkIn(span) : words.agentsWork}`, LABEL)],
    word('━', GOOD, words.worksNow),
  ]
}

const coloursGroup = (hasCodex: boolean): Row[] => {
  const words = tr().legend
  return [
    word(GLYPH.square, CLAUDE, 'Claude'),
    ...(hasCodex ? [word(GLYPH.square, CODEX, 'Codex')] : []),
    word(GLYPH.square, COMPUTER, words.computer),
    word(GLYPH.square, GOOD, words.runsOrPassed),
    word(GLYPH.square, COLORS.warn, words.highOrWaits),
    word(GLYPH.square, COLORS.bad, words.usedOrFailed(90)),
  ]
}

const agentsGroup = (hasCodex: boolean): Row[] => {
  const words = tr().legend
  return [
    word(ICON.running, GOOD, words.running),
    word(ICON.done, GOOD, words.done),
    word(ICON.failed, COLORS.bad, words.failed),
    word(ICON.stopped, QUIET, words.stopped),
    ...(hasCodex ? [word(ICON.child, TEXT, words.childAgent)] : []),
    word('84k', QUIET, words.tokens),
    [seg(words.backgroundLoops(1), QUIET)],
    ...words.loopKinds.split('\n').map((kind): Row => [seg(kind, LABEL)]),
  ]
}

const checksGroup = (): Row[] => {
  const words = tr().legend
  return [
    word(GLYPH.square, GOOD, words.allowedByRule),
    word(ICON.approved, TEXT, words.approved),
    word(ICON.pending, COLORS.warn, words.asksYou),
    word(ICON.failed, COLORS.bad, words.denied),
  ]
}

const logGroup = (): Row[] => {
  const words = tr().legend
  return [
    [...skyline([2, 5, 3, 8], 8, () => mix(TRACK, CLAUDE, 0.8)), seg(` ${words.minuteOfLines}`, LABEL)],
    word(ICON.done, GOOD, words.done),
    word(ICON.failed, COLORS.bad, words.error),
    word(ICON.advisor, CLAUDE, words.advisorAsked),
    word(ICON.you, TEXT, words.you),
    word(ICON.step, QUIET, words.step),
    word('×8', QUIET, words.sameLine),
  ]
}

const signsGroup = (): Row[] => {
  const words = tr().legend
  return [
    word(ICON.alert, COLORS.bad, words.needsYou),
    word(`${moon(15)} ${moon(50)} ${moon(100)}`, CLAUDE, words.contextFills),
    word(ICON.reset, QUIET, words.limitAnew),
    word(ICON.dirty, TEXT, words.notSaved),
    word(ICON.changed, QUIET, words.changedFiles),
    word(ICON.fresh, QUIET, words.newFiles),
    word(ICON.push, QUIET, words.toPush),
    word(ICON.pull, QUIET, words.toPull),
    word(ICON.opens, QUIET, words.opensOnClick),
    word(ICON.notifyOn, LABEL, words.tellsWhenWaits),
    word(ICON.soundOn, LABEL, words.chimes),
    [seg(`${words.byKeys} `, QUIET), seg('ctrl+x tab', LABEL)],
    [seg('tab', LABEL)],
    [seg('enter', LABEL)],
  ]
}

const fontGroup = (): Row[] => {
  const words = tr().legend
  return lookOf().icons === 'nerd'
    ? [[seg(`${words.boxesInstead} `, LABEL), seg('/wavedeck font', TEXT)]]
    : [[seg(`${words.nicerOnes} `, LABEL), seg('/wavedeck font', TEXT)]]
}

export const legendRows = (width: number, span: string, hasCodex = true): Row[] => {
  const words = tr().legend
  const groups: [string, Row[]][] = [
    [words.icons, fontGroup()],
    [words.bars, barsGroup(span)],
    [words.colours, coloursGroup(hasCodex)],
    [words.agents, agentsGroup(hasCodex)],
    [words.allowed, checksGroup()],
    [words.log, logGroup()],
    [words.signs, signsGroup()],
  ]
  return groups.flatMap(([name, parts]) =>
    flow(parts, width - LEAD_WIDTH).map((row, index): Row => [seg(`  ${padTo(index === 0 ? name : '', NAME_WIDTH)}`, QUIET), ...row]),
  )
}
