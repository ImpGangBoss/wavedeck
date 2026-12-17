import { TEXT, QUIET, TRACK, COMPUTER, GLYPH, lookOf } from './look'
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
      const lit = cell < end ? color : cell === end ? mix(TRACK, color, Math.min(1, level) * (1 - dim * 0.7)) : TRACK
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

export const skyline = (values: number[], top: number, color: (value: number) => Ink): Seg[] =>
  merged(
    values.map(value => {
      if (value <= 0) return seg('▁', TRACK)
      const level = Math.min(LEVELS.length - 1, Math.floor((value / Math.max(top, 1)) * LEVELS.length))
      return seg(LEVELS[level] ?? '▇', color(value))
    }),
  )

type Bar = {
  key: string
  icon: string
  name: string
  pct: number
  details: Row
  own: Ink
  mark?: number | null
  warn?: number
  bad?: number
}

export const bar = (
  glyph: string,
  { key, icon, name, pct, details, own, mark = null, warn = WARN_FROM, bad = RED_FROM }: Bar,
  grid: Grid,
): Row => {
  const percent = Math.round(pct)
  const gauge = grid.barWidth > 0 ? [barOf(key, glyph, percent, grid.barWidth, own, mark, warn, bad)] : []
  const tail = grid.hasDetails && details.length > 0 ? [seg('  '), ...details] : []
  return [
    ...lead(icon, name, shade(percent, own, warn, bad)),
    ...gauge,
    seg(`${percent}%`.padStart(5), shade(percent, TEXT, warn, bad), true),
    ...tail,
  ]
}

/** What runs out is yellow only when it is used faster than time goes: 80 % of a limit near its end is no trouble. */
export const budget = (spec: Bar, grid: Grid) => {
  const isOnPace = spec.mark != null && spec.pct <= spec.mark
  return bar(GLYPH.square, { ...spec, warn: spec.warn || (isOnPace ? 90 : WARN_FROM) }, grid)
}

export const load = (name: string, icon: string, pct: number, details: Row, grid: Grid) =>
  bar('━', { key: name, icon, name, pct, details, own: COMPUTER }, grid)

export const pairOf = (used: string, total: string): Row => [seg(used, TEXT), seg(` / ${total}`, QUIET)]
