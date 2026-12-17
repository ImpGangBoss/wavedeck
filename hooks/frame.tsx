import type { EngineInterface } from 'claude-code'

import type { Snap, TestRun } from '../types'
import type { Job, Table } from './agents'
import { faultKey } from './core'
import type { Deck } from './deck'
import type { Grid } from './grid'
import { EDGE, CLAUDE, ICON, QUIET } from './look'
import { lineOf, waveOf } from './live'
import type { Corner, Ring } from './live'
import { fitRow, isLive, lengthOf, seg } from './row'
import type { Item, Live, Row, Seg } from './row'

export const TITLE = 'Wavedeck'
export const LEGEND = 'legend'

type Elements = ReturnType<EngineInterface['ui']['resolve']>
type ClientElements = Extract<Elements, { Client: unknown }>

export type Render = {
  surface: string
  props: { bodyColumns: number; placement?: string; scroll?: { bodyRows: number }; view?: { agentId?: string | null } }
}

export type Env = {
  isStill: boolean
  /** `surface:module` of the moving parts that faulted. */
  faulted: ReadonlySet<string>
  hasMono: boolean
  press: (row: string) => unknown
  advisorLabel?: string
}

export type Drawing = {
  render: Render
  elements: Elements
  env: Env
  deck: Deck
  snap: Snap | null
  unfolded: string | null
  now: number
  width: number
  room: number
  isWave: boolean
  jobs: Job[]
  codexJobs: Job[]
  runs: TestRun[]
  /** The runs that may call for the person: a dotnet run kept from an earlier session is only a quiet row. */
  alertRuns: TestRun[]
  hidden: number
  /** How often each moving part's key has been used in this drawing: a tree takes each key once. */
  keys: Map<string, number>
}

export type Head = { title: string; icon: string; color: string; right: Row }

export type Panel = {
  drawing: Drawing
  width: number
  padding: number
  innerWidth: number
  grid: Grid
  table: Table
  alerts: Item[]
  hasLegend: boolean
  /** Inline above the prompt the engine's own frame is the pane's: no sides, no bottom. */
  isBare: boolean
  headings: Set<unknown>
  /** The most rows an open row may unfold into while a section is built. */
  mostDetails: number
  /** Whether the rows built last held the open one. */
  hasOpenRow: boolean
}

export type Built = {
  body: unknown[]
  crest: (ring: Ring, offset: number) => unknown
  bottomOf: (ring: Ring | null, offset: number) => unknown
  inside: (content: unknown) => unknown
  headings: Set<unknown>
  width: number
}

const MODULES: Record<Live['live'], string> = {
  gauge: './gauge.tsx',
  lane: './lane.tsx',
  clock: './clock.tsx',
  wave: './wave.tsx',
  surge: './surge.tsx',
  sign: './sign.tsx',
}

export const isLoose = (drawing: Drawing, module: string) =>
  !('Client' in drawing.elements) || drawing.env.isStill || drawing.env.faulted.has(faultKey(drawing.render.surface, module))

const moving = (drawing: Drawing, part: Live, row: string) => {
  if (isLoose(drawing, MODULES[part.live]) || !('Client' in drawing.elements)) return null
  const { Client } = drawing.elements
  const used = drawing.keys.get(part.key) ?? 0
  drawing.keys.set(part.key, used + 1)
  const at = { key: used === 0 ? part.key : `${part.key}~${used}`, width: part.width, height: 1, props: { ...part.props, row } }
  // The module path is a literal: the engine reads it before the code runs.
  switch (part.live) {
    case 'gauge':
      return <Client {...at} module="./gauge.tsx" />
    case 'lane':
      return <Client {...at} module="./lane.tsx" />
    case 'clock':
      return <Client {...at} module="./clock.tsx" />
    case 'wave':
      return <Client {...at} module="./wave.tsx" />
    case 'surge':
      return <Client {...at} module="./surge.tsx" />
    case 'sign':
      return <Client {...at} module="./sign.tsx" />
  }
}

export const pieces = (drawing: Drawing, row: Row, key = '', id = key) => {
  const { Box, Text, Button } = drawing.elements
  const out: unknown[] = []
  let buttonCount = 0
  let run: Seg[] = []
  const flush = () => {
    if (run.length === 0) return
    const texts = run.map(piece => (
      <Text color={piece.color} {...(piece.bold ? { bold: true } : {})} {...(piece.back ? { backgroundColor: piece.back } : {})}>
        {piece.text}
      </Text>
    ))
    buttonCount += 1
    const label =
      run
        .map(piece => piece.text)
        .join('')
        .trim() || key
    out.push(
      key ? (
        <Button key={buttonCount === 1 ? key : `${key}:${buttonCount}`} plain label={label} onPress={() => drawing.env.press(id)}>
          {texts}
        </Button>
      ) : (
        <Box flexShrink={0}>{texts}</Box>
      ),
    )
    run = []
  }
  for (const piece of row) {
    const part = isLive(piece) ? moving(drawing, piece, id) : null
    if (part) {
      flush()
      out.push(<Box flexShrink={0}>{part}</Box>)
    } else run.push(...(isLive(piece) ? piece.still : [piece]))
  }
  flush()
  return out as never
}

const sideOf = (panel: Panel) => (panel.drawing.isWave ? '' : '│')

/** `mark` stands in the first padding cell at the left of the row, next to the frame, so that it costs no column. */
export const inside = (panel: Panel, content: unknown, mark: unknown = null) => {
  const { Box, Text } = panel.drawing.elements
  const { width, padding, innerWidth } = panel
  if (panel.isBare) return <Box width={width}>{content as never}</Box>
  const side = sideOf(panel)
  return (
    <Box width={panel.drawing.isWave ? width - 2 : width}>
      <Box flexShrink={0}>
        <Text color={EDGE}>{side}</Text>
        {(mark ?? <Text> </Text>) as never}
        <Text>{' '.repeat(padding - 1)}</Text>
      </Box>
      <Box width={innerWidth} flexShrink={0} overflow="hidden">
        {content as never}
      </Box>
      <Box flexShrink={0}>
        <Text color={EDGE}>{`${' '.repeat(padding)}${side}`}</Text>
      </Box>
    </Box>
  )
}

export const line = (panel: Panel, row: Row) => {
  const { Box } = panel.drawing.elements
  return inside(panel, <Box>{pieces(panel.drawing, fitRow(row, panel.innerWidth))}</Box>)
}

export const headRoom = (panel: Panel, title: string) =>
  panel.isBare ? panel.width - title.length - 5 : panel.width - 2 * panel.padding - title.length - 7

const ending = (panel: Panel, corner: string) => `${'─'.repeat(panel.padding - 1)}${corner}`

const headingCorners = (isWave: boolean, isFirst: boolean): [string, string] => {
  if (isWave) return ['', '']
  return isFirst ? ['╭', '╮'] : ['├', '┤']
}

export const heading = (panel: Panel, { title, icon, color, right }: Head, isFirst: boolean) => {
  const { Box } = panel.drawing.elements
  const { width, padding } = panel
  const { isWave } = panel.drawing
  const rightWidth = right.length > 0 ? lengthOf(right) + 1 : 0
  const fill = Math.max(0, width - 2 * padding - title.length - 5 - rightWidth)
  const [start, end] = headingCorners(isWave, isFirst)
  const row = (
    <Box width={isWave ? width - 2 : width}>
      {pieces(panel.drawing, [
        seg(`${start}${'─'.repeat(padding - 1)} `, EDGE),
        seg(`${icon} `, color),
        seg(`${title} `, color, true),
        seg('─'.repeat(fill), EDGE),
        ...(right.length > 0 ? [seg(' '), ...right, seg(' ')] : [seg('─', EDGE)]),
        seg(ending(panel, end), EDGE),
      ])}
    </Box>
  )
  panel.headings.add(row)
  return row
}

export const crest = (panel: Panel, { title, icon, color, right }: Head, ring: Ring, offset: number) => {
  const { Box } = panel.drawing.elements
  const { width, padding } = panel
  const from = padding + 3
  const rightWidth = right.length > 0 ? lengthOf(right) + 2 : 0
  const to = width - padding - rightWidth
  return (
    <Box width={width}>
      {pieces(panel.drawing, [
        waveOf('top', offset, padding, ring, color, { corner: 'first' }),
        seg(` ${icon} `, color),
        waveOf('top', offset + from, to - from, ring, color, { words: `${title} ` }),
        ...(right.length > 0 ? [seg(' '), ...right, seg(' ')] : []),
        waveOf('top', offset + width - padding, padding, ring, color, { corner: 'last' }),
      ])}
    </Box>
  )
}

const waveBit = (panel: Panel, ring: Ring | null, start: number, length: number, still: string, corner: Corner = '') => {
  if (!ring) return <panel.drawing.elements.Text color={EDGE}>{still}</panel.drawing.elements.Text>
  return pieces(panel.drawing, [waveOf('bottom', start, length, ring, CLAUDE, { corner })])
}

export const bottomOf = (panel: Panel, ring: Ring | null, offset: number) => {
  const { Box, Text, Button } = panel.drawing.elements
  const { width, padding } = panel
  if (panel.hasLegend) {
    const hint = panel.drawing.unfolded === LEGEND ? ' hide legend' : ' legend'
    const rule = Math.max(0, width - padding - hint.length - 4)
    return (
      <Box width={width}>
        {waveBit(panel, ring, offset, rule + 1, `╰${'─'.repeat(rule)}`, 'first')}
        <Text> </Text>
        <Button key={LEGEND} plain label="legend" onPress={() => panel.drawing.env.press(LEGEND)}>
          <Text color={QUIET}>{`${ICON.legend}${hint}`}</Text>
        </Button>
        <Text> </Text>
        {waveBit(panel, ring, offset + width - padding, padding, ending(panel, '╯'), 'last')}
      </Box>
    )
  }
  if (!ring) return <Text color={EDGE}>{`╰${'─'.repeat(width - 2)}╯`}</Text>
  return (
    <Box width={width}>
      {waveBit(panel, ring, offset, 1, '', 'first')}
      {waveBit(panel, ring, offset + 1, width - 2, '')}
      {waveBit(panel, ring, offset + width - 1, 1, '', 'last')}
    </Box>
  )
}

export const drawnBare = (drawing: Drawing, { body, width }: Built) => (
  <drawing.elements.Box flexDirection="column" width={width} flexShrink={0} {...(drawing.env.hasMono ? { mono: true as const } : {})}>
    {body as never}
  </drawing.elements.Box>
)

const sideEdge = (drawing: Drawing, name: 'left' | 'right', ring: Ring, joints: number[], isOuter: boolean) => {
  const { Text } = drawing.elements
  const { Client } = drawing.elements as ClientElements
  if (!isOuter)
    return <Text color={EDGE}>{Array.from({ length: ring.rows }, (_, i) => lineOf(name, '', joints.includes(i))).join('\n')}</Text>
  const { key, props } = waveOf(name, 0, ring.rows, ring, CLAUDE, { joints })
  return <Client key={key} width={1} height={ring.rows} props={props} module="./wave.tsx" />
}

/** Both panels of a wide pane are one frame for the light: `frameWidth` is its width, and the edges between them stay calm. */
export const drawn = (drawing: Drawing, built: Built, height = 0, offset = 0, frameWidth = built.width) => {
  const { Box, Text } = drawing.elements
  const { width, headings } = built
  const ground = drawing.env.hasMono ? { mono: true as const } : {}
  const rows = [...built.body, ...Array.from({ length: Math.max(0, height - built.body.length) }, () => built.inside(<Text> </Text>))]
  if (!drawing.isWave) {
    return (
      <Box flexDirection="column" width={width} flexShrink={0} {...ground}>
        {rows as never}
        {built.bottomOf(null, offset) as never}
      </Box>
    )
  }
  const ring = { width: frameWidth, rows: rows.length - 1 }
  const joints = rows.slice(1).flatMap((row, index) => (headings.has(row) ? [index] : []))
  return (
    <Box flexDirection="column" width={width} flexShrink={0} {...ground}>
      {built.crest(ring, offset) as never}
      <Box width={width}>
        <Box width={1} flexShrink={0}>
          {sideEdge(drawing, 'left', ring, joints, offset === 0)}
        </Box>
        <Box flexDirection="column" width={width - 2} flexShrink={0}>
          {rows.slice(1) as never}
        </Box>
        <Box width={1} flexShrink={0}>
          {sideEdge(drawing, 'right', ring, joints, offset + width === frameWidth)}
        </Box>
      </Box>
      {built.bottomOf(ring, offset) as never}
    </Box>
  )
}
