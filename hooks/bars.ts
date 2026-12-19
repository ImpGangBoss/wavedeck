import type { GaugeFace, IconName } from './face'
import { TEXT, QUIET, TRACK, COMPUTER, GLYPH, ICON, lookOf, moon } from './look'
import type { Grid } from './grid'
import { lead, merged, mix, RED_FROM, seg, shade } from './row'
import type { Ink, Live, Row, Seg } from './row'

const WARN_FROM = 75

/** A full block would join the row above. */
const LEVELS = '▁▂▃▄▅▆▇'

const clampPercent = (percent: number) => Math.min(100, Math.max(0, percent))

/** The cells of a bar. The last lit one is as bright as the level got into it, and is never dark above zero; `dim` (0 to 1)
 * fades it. `mark` is a second level, in percent, shown as a hollow cell. */
export const cellsOf = (
  glyph: string,
  percent: number,
  width: number,
  own: Ink,
  dim = 0,
  mark: number | null = null,
  warn = WARN_FROM,
  bad = RED_FROM,
): Seg[] => {
  const color = shade(percent, own, warn, bad)
  const exact = (clampPercent(percent) / 100) * width
  const end = percent > 0 ? Math.max(0, Math.ceil(exact - 0.001) - 1) : -1
  const markAt = mark === null ? -1 : Math.min(width - 1, Math.floor((clampPercent(mark) / 100) * width))
  return merged(
    Array.from({ length: width }, (_, cell) => {
      const level = end === 0 ? Math.max(0.4, Math.min(1, exact)) : exact - cell
      // A square is counted whole: a half-lit one read as a third colour. A line (━) keeps its blend, which reads as length.
      const shown = glyph === '━' ? Math.min(1, level) : end === 0 || level >= 0.5 ? 1 : 0
      const lit = cell < end ? color : cell === end ? mix(TRACK, color, shown * (1 - dim * 0.7)) : TRACK
      return cell === markAt ? seg(GLYPH.mark, cell <= end ? color : QUIET) : seg(glyph, lit)
    }),
  )
}

export const barOf = (
  key: string,
  glyph: string,
  percent: number,
  width: number,
  own: Ink,
  mark: number | null = null,
  warn = WARN_FROM,
  bad = RED_FROM,
): Live => ({
  live: 'gauge',
  key: `gauge-${key}`,
  width,
  props: { glyph, pct: Math.round(percent), width, own, mark, warn, bad, look: lookOf() },
  still: cellsOf(glyph, percent, width, own, 0, mark, warn, bad),
})

/** One cell of a chart drawn as a picture: how full it is, 0 to 1 of its row, and its colour. */
export type BarCell = { fill: number; color: Ink }

/** A chart in a row: eighth blocks on the terminal; where the face is proportional and its blocks come from another face that
 * leaves gaps between rows, the same cells drawn as a picture (`barsPicture`). Never a moving part. */
export const barsOf = (key: string, cells: BarCell[], still: Seg[], rows = 1): Live => ({
  live: 'bars',
  key: `bars-${key}`,
  width: cells.length,
  props: { cells, rows },
  still: merged(still),
})

/** The cells as an SVG as wide as the row's slot and as tall as `rows` rows: each cell a column filled from the bottom. */
export const barsPicture = (cells: BarCell[]) => {
  const columns = cells
    .map((cell, index) =>
      cell.fill > 0
        ? `<rect x="${index + 0.08}" y="${((1 - cell.fill) * 8).toFixed(2)}" width="0.84" height="${(cell.fill * 8).toFixed(2)}" fill="${cell.color}"/>`
        : '',
    )
    .join('')
  // A width far past any slot: the drawing takes the slot's width and the given height, stretched to them.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${cells.length * 100}" height="8" viewBox="0 0 ${cells.length} 8" preserveAspectRatio="none">${columns}</svg>`
}

export const skyline = (values: number[], top: number, color: (value: number, index: number) => Ink): Row => {
  const cells = values.map((value, index): [Seg, BarCell] => {
    if (value <= 0) return [seg('▁', TRACK), { fill: 1 / 8, color: TRACK }]
    const level = Math.min(LEVELS.length - 1, Math.floor((value / Math.max(top, 1)) * LEVELS.length))
    const ink = color(value, index)
    return [seg(LEVELS[level] ?? '▇', ink), { fill: (level + 1) / 8, color: ink }]
  })
  return [barsOf(values.join(','), cells.map(([, cell]) => cell), cells.map(([still]) => still))]
}

type Bar = {
  key: string
  icon: IconName & (keyof typeof ICON | 'context')
  name: string
  pct: number
  details: Row
  /** The details whole, for the face, where the row draws a chart in their place or pads them. */
  words?: Row
  isQuiet?: boolean
  own: Ink
  mark?: number | null
  warn?: number
  bad?: number
}

/** A gauge both ways from one spec: the row in cells, and what it says. */
type Gauge = { row: Row; face: GaugeFace }

const bar = (
  glyph: string,
  { key, icon, name, pct, details, words = details, isQuiet, own, mark = null, warn = WARN_FROM, bad = RED_FROM }: Bar,
  grid: Grid,
): Gauge => {
  const percent = Math.round(pct)
  const ink = shade(percent, own, warn, bad)
  const gauge = grid.barWidth > 0 ? [barOf(key, glyph, percent, grid.barWidth, own, mark, warn, bad)] : []
  const tail = grid.hasDetails && details.length > 0 ? [seg('  '), ...details] : []
  return {
    row: [
      // A warning has a sign of its own: not every eye tells its colour.
      ...lead(ink !== own ? ICON.alert : icon === 'context' ? moon(pct) : ICON[icon], name, ink),
      ...gauge,
      seg(`${percent}%`.padStart(5), shade(percent, TEXT, warn, bad), true),
      ...tail,
    ],
    face: {
      kind: 'gauge',
      icon,
      name,
      pct: clampPercent(percent),
      own,
      ink,
      mark: mark === null ? null : clampPercent(mark),
      detail: words,
      ...(isQuiet ? { isQuiet } : {}),
    },
  }
}

/** What runs out is yellow only when it is used faster than time goes: 80 % of a limit near its end is no trouble. */
export const budget = (spec: Bar, grid: Grid) => {
  const isOnPace = spec.mark != null && spec.pct <= spec.mark
  return bar(GLYPH.square, { ...spec, warn: spec.warn || (isOnPace ? 90 : WARN_FROM) }, grid)
}

export const load = (spec: Omit<Bar, 'own'>, grid: Grid) => bar('━', { ...spec, own: COMPUTER }, grid)

export const pairOf = (used: string, total: string): Row => [seg(used, TEXT), seg(` / ${total}`, QUIET)]
