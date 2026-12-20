import type { Drawing } from './drawing'
import { everyLimit } from './everyLimit'
import type { LimitItem } from './everyLimit'
import type { GaugeFace } from './face'
import type { Grid } from './grid'
import { barOf } from './bars'
import { LEAST_AHEAD } from './limits'
import { CLAUDE, COLORS, GLYPH, ICON, LABEL, QUIET, TEXT, moon } from './look'
import { lengthOf, padTo, seg, widthOf } from './row'
import type { Ink, Item, Row } from './row'
import { contextItem } from './session'

/** A gauge of the one table: whose it is stands in a column of its own, said once for the rows of one tool. */
export type LedgerItem = LimitItem & { tool: string; toolInk: Ink; isFirst: boolean }

export const ledgerItems = (drawing: Drawing, grid: Grid): LedgerItem[] => {
  const context = contextItem(drawing.deck, grid, drawing.snap?.trend) as LimitItem | null
  const tools = everyLimit(drawing, grid)
  const [first] = tools
  const withContext = first?.tool === 'Claude' || !context ? tools : [{ tool: 'Claude', ink: CLAUDE, items: [] }, ...tools]
  return withContext.flatMap(({ tool, ink, items }) => {
    const all = tool === 'Claude' && context ? [context, ...items] : items
    return all.map((item, index) => ({ ...item, tool, toolInk: ink, isFirst: index === 0 }))
  })
}

/** As on the cards: red is nearly gone, yellow is used ahead of the time. */
export const gaugeInk = (face: GaugeFace): Ink => {
  if (face.isQuiet) return QUIET
  if (face.ink === COLORS.bad) return COLORS.bad
  return face.mark === null || face.isTooEarly ? face.ink : isAheadOf(face) ? COLORS.warn : face.own
}

const isAheadOf = (face: GaugeFace) => face.mark !== null && !face.isTooEarly && face.pct - face.mark >= LEAST_AHEAD

const ALWAYS = 0
const NEVER = 101

/** On a long bar only what is past the mark is yellow; a share without a pace has the colour its own rules gave it. */
const gaugeBar = (item: LedgerItem, width: number) => {
  const { face } = item
  const hasPace = face.mark !== null && !face.isTooEarly
  const own = face.isQuiet ? QUIET : face.own
  const [warn, bad] = [!hasPace && face.ink === COLORS.warn ? ALWAYS : NEVER, face.ink === COLORS.bad ? ALWAYS : NEVER]
  return barOf(item.key, GLYPH.square, face.pct, width, own, face.mark, face.isQuiet ? NEVER : warn, face.isQuiet ? NEVER : bad, isAheadOf(face) && !face.isQuiet)
}

const LEAST_BAR = 5
const PERCENT = 5
const SIGN = 2

export const ledgerRows = (items: LedgerItem[], width: number): Item[] => {
  const name = Math.max(...items.map(item => widthOf(item.face.name))) + 2
  const tool = Math.max(...items.map(item => widthOf(item.tool))) + 2
  const room = width - SIGN - tool - name - PERCENT
  const detail = Math.max(...items.map(item => lengthOf(item.face.detail))) + 2
  const hasDetail = room - detail >= LEAST_BAR
  const bar = room - (hasDetail ? detail : 0)
  return items.map((item): Item => {
    const { face } = item
    const ink = gaugeInk(face)
    const isLoud = ink === COLORS.warn || ink === COLORS.bad
    const sign = isLoud ? ICON.alert : face.icon === 'context' ? moon(face.pct) : ICON[face.icon as 'hours']
    const row: Row = [
      seg(`${sign} `, isLoud ? ink : face.isQuiet ? QUIET : face.own),
      seg(padTo(item.isFirst ? item.tool : '', tool), item.toolInk, true),
      seg(padTo(face.name, name), LABEL),
      ...(bar >= LEAST_BAR ? [gaugeBar(item, bar)] : []),
      seg(`${Math.round(face.pct)}%`.padStart(PERCENT), isLoud ? ink : face.isQuiet ? LABEL : TEXT, true),
      ...(hasDetail ? [seg('  '), ...face.detail] : []),
    ]
    return { ...item, row }
  })
}

/** From this width the two windows of a tool stand in one row: each tool is a row, each window a column. */
export const MATRIX_FROM = 72
/** Between the columns: the divider's place, with the pointer of the right one. */
export const MATRIX_GAP = 3
const CELL = 6
const LEAST_MATRIX_BAR = 5

export type MatrixRow = { left: Item | null; right: Item | null }
export type Matrix = { widths: [number, number]; head: Row; rows: MatrixRow[]; long: Item[] }

/** The limits with a window each: 5 hours under 5 hours, 7 days under 7 days. What has no window is a long row over them.
 *  Null where two columns leave the bars no room. */
export const matrixOf = (items: LedgerItem[], width: number): Matrix | null => {
  const windows = items.filter(item => item.face.icon === 'hours' || item.face.icon === 'days')
  const others = items.filter(item => !windows.includes(item))
  const tools = [...new Set(windows.map(item => item.tool))]
  const tool = Math.max(...tools.map(name => widthOf(name)), ...others.map(item => widthOf(item.face.name)), 0) + 2
  const detail = Math.max(0, ...windows.map(item => lengthOf(item.face.detail))) + 2
  const bar = Math.floor((width - SIGN - tool - MATRIX_GAP - 2 * (CELL + detail)) / 2)
  if (bar < LEAST_MATRIX_BAR) return null
  const cell = bar + CELL + detail
  const numberOf = (face: GaugeFace): Row => {
    const ink = gaugeInk(face)
    const isLoud = ink === COLORS.warn || ink === COLORS.bad
    return [seg(isLoud ? ` ${ICON.alert}` : '  ', ink), seg(`${Math.round(face.pct)}%`.padStart(CELL - 2), isLoud ? ink : face.isQuiet ? LABEL : TEXT, true)]
  }
  const cellOf = (item: LedgerItem): Row => [gaugeBar(item, bar), ...numberOf(item.face), seg('  '), ...item.face.detail]
  const rows = tools.map((name): MatrixRow => {
    const own = windows.filter(item => item.tool === name)
    const [hours, days] = [own.find(item => item.face.icon === 'hours'), own.find(item => item.face.icon === 'days')]
    const lead = seg(padTo(`  ${name}`, SIGN + tool), own[0]!.toolInk, true)
    return {
      left: { ...(hours ?? { key: `no-hours-${name}`, more: null }), row: [lead, ...(hours ? cellOf(hours) : [])] },
      right: days ? { ...days, row: cellOf(days) } : null,
    }
  })
  const long = others.map((item): Item => {
    const { face } = item
    const end = Math.max(detail, lengthOf(face.detail) + 2)
    return {
      ...item,
      row: [
        seg(`${face.icon === 'context' ? moon(face.pct) : ICON.cost} `, gaugeInk(face) === CLAUDE ? CLAUDE : gaugeInk(face)),
        seg(padTo(face.name, tool), LABEL),
        gaugeBar(item, Math.max(LEAST_MATRIX_BAR, width - SIGN - tool - CELL - end)),
        ...numberOf(face),
        seg('  '),
        ...face.detail,
      ],
    }
  })
  const nameOf = (icon: string) => windows.find(item => item.face.icon === icon)?.face.name ?? ''
  const head: Row = windows.length === 0 ? [] : [seg(padTo('', SIGN + tool) + padTo(nameOf('hours'), cell + MATRIX_GAP) + nameOf('days'), QUIET)]
  return { widths: [SIGN + tool + cell, cell], head, rows, long }
}
