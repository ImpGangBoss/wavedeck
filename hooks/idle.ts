import { codexRows, geminiRows, otherRows } from './agents'
import type { Drawing } from './drawing'
import type { GaugeFace } from './face'
import type { Grid } from './grid'
import { COLORS, ICON, LABEL, QUIET } from './look'
import { lengthOf, padTo, seg, widthOf } from './row'
import type { Columns, Item, Row } from './row'
import { tr } from './text'

const facesOf = ({ left, right }: Columns) => [...left, ...right].flatMap(({ face }) => (face?.kind === 'gauge' ? [face] : []))

type IdleTool = { name: string; own: GaugeFace[]; others: GaugeFace[] }

const idleTools = ({ read, snap, now }: Pick<Drawing, 'read' | 'snap' | 'now'>, grid: Grid): IdleTool[] =>
  [
    { name: 'Codex', own: read?.codex && !snap?.codex ? facesOf(codexRows(read.codex, now, grid)) : [], others: [] },
    {
      name: 'Gemini',
      own: read?.gemini && !snap?.gemini ? facesOf(geminiRows(read.gemini, now, grid)) : [],
      others: read?.gemini && !snap?.gemini ? facesOf(otherRows(read.gemini, now, grid)) : [],
    },
  ].filter(({ own }) => own.length > 0)

const numberOf = ({ pct, ink }: GaugeFace) => seg(`${Math.round(pct)}%`, ink === COLORS.bad ? ink : LABEL)

const fullest = (faces: GaugeFace[]) => faces.reduce((most, face) => (face.pct > most.pct ? face : most))

/** The tools that do nothing now share one quiet row, so that it can be seen which of them still has room for work: each with
 *  the fullest of its limits, as that one ends first. All of them, with their resets, unfold. */
export const idleItem = (drawing: Pick<Drawing, 'read' | 'snap' | 'now'>, grid: Grid, width = Infinity): Item | null => {
  const tools = idleTools(drawing, grid)
  if (tools.length === 0) return null
  const name = tr().sections.idleTools(tools.length)
  const said = tools.flatMap(({ name: tool, own }, index): Row => [seg(`${index > 0 ? ' · ' : ''}${tool} `, QUIET), numberOf(fullest(own))])
  const whole: Row = [seg(`${ICON.idle} ${name}  `, QUIET), ...said]
  const limits = tools.flatMap(({ name: tool, own, others }) => [...own, ...others].map(face => ({ whose: `${face.owner ?? tool} ${face.name}`, face })))
  const longest = Math.max(...limits.map(({ whose }) => widthOf(whose))) + 2
  const more = () => limits.map(({ whose, face }): Row => [seg(padTo(whose, longest), QUIET), numberOf(face), seg('  '), ...face.detail])
  return { key: 'idle-tools', row: lengthOf(whole) <= width ? whole : said, more, face: { kind: 'idle', name, tools: said } }
}
