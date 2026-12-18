import type { EngineInterface } from 'claude-code'

import type { Snap, Switches, TestRun } from '../types'
import type { Job, Table } from './agents'
import { faultKey } from './core'
import type { Deck } from './deck'
import type { Grid } from './grid'
import { EDGE, CLAUDE, ICON, LABEL, QUIET } from './look'
import { lineOf, waveOf } from './live'
import type { Corner, Ring } from './live'
import { barsPicture } from './bars'
import type { BarCell } from './bars'
import { cut, fitRow, isLive, lengthOf, seg, shortenRow, widthOf } from './row'
import type { Ink, Item, Live, Row, Seg } from './row'
import { tr } from './text'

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
  /** The icons asked for in the options; a surface may draw plain signs instead (`iconsFor`). */
  icons?: 'plain' | 'nerd'
  /** `surface:module` of the moving parts that faulted. */
  faulted: ReadonlySet<string>
  press: (row: string) => unknown
  /** Flips one of the switches on the frame; absent where nobody can press (a test, a still picture). */
  flip?: (name: keyof Switches) => unknown
  /** Whether `notify` is on, so that the frame has its switches. */
  isNotifying?: boolean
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
  /** The switches of the notifications, drawn on the frame by the legend; null with `notify` off. */
  switches: Switches | null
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
  /** Each heading row, with the colour of its section. */
  headings: Map<unknown, Ink>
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
  headings: Map<unknown, Ink>
  width: number
}

const MODULES: Record<Live['live'], string> = {
  gauge: './gauge.tsx',
  lane: './lane.tsx',
  clock: './clock.tsx',
  wave: './wave.tsx',
  surge: './surge.tsx',
  sign: './sign.tsx',
  bars: '',
}

export const isLoose = (drawing: Drawing, module: string) =>
  !('Client' in drawing.elements) || drawing.env.isStill || drawing.env.faulted.has(faultKey(drawing.render.surface, module))

const moving = (drawing: Drawing, part: Live, row: string) => {
  if (part.live === 'bars' || isLoose(drawing, MODULES[part.live]) || !('Client' in drawing.elements)) return null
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

/** VS Code and the phones draw a Button's label alone: there a row is drawn as text, and its name is the button, with
 * chrome, as Flightdeck's filters are. Nor do they run surface modules: `ui.resolve` still answers a `Client`
 * there, which draws as an empty Box, so the moving parts, the details that unfold among them, would leave blank rows. */
const LABEL_ONLY = new Set(['vscode', 'mobile'])

/** Marks, among the faults, that this Claude Code refused a sign's cell inside a row's Button (before 2.1.352). */
export const SIGN_CELLS = 'desktop:sign-cells'
export const isLabelOnly = (drawing: Drawing) => LABEL_ONLY.has(drawing.render.surface)

/** Where the face is proportional (VS Code draws no `mono`), no frame drawn in characters lines up: there every section is a
 * Box the surface frames itself, as Flightdeck draws its panels. Not inline, where the engine's frame is the pane's. */
export const isFramedBySurface = (drawing: Drawing) => isLabelOnly(drawing) && !drawing.isWave

/** The elements a surface really draws: without `Client` where it runs no surface module, so every part is drawn still. */
export const drawnElements = (surface: string, elements: Elements): Elements => {
  if (!LABEL_ONLY.has(surface) || !('Client' in elements)) return elements
  const { Client: _, ...rest } = elements
  return rest as Elements
}

/** A piece of a row off the terminal, where the face is proportional and its signs come from wider faces: words stay one
 * text, which the fixed width of their column holds; a piece without a letter or a digit (an icon and its space, a bar, a
 * chart, a lane) is art drawn in cells, one Box each, so that it keeps its length. A sign is clipped to its cell only where
 * another sign follows it (a bar, a chart); before a space or at the end it may reach into the next cell. */
export const gridParts = (text: string): { text: string; isCell: boolean; isClipped?: boolean }[] => {
  if (/[\p{L}\p{N}]/u.test(text)) return [{ text, isCell: false }]
  const chars = [...text]
  return chars.map((char, index) => ({ text: char, isCell: true, isClipped: char !== ' ' && (chars[index + 1] ?? ' ') !== ' ' }))
}

/** Off the grid (VS Code draws no `mono`: its face is proportional) a line counted in cells is not the room it was counted
 * for: there it grows to fill what its row leaves, cut where the room ends. */
export const stretch = (drawing: Drawing, color: string = EDGE) => {
  const { Box, Text } = drawing.elements
  return (
    <Box flexGrow={1} flexShrink={1} minWidth={0} overflow="hidden">
      <Text color={color} wrap="clip">
        {'─'.repeat(drawing.width)}
      </Text>
    </Box>
  )
}

/** A row's height in CSS pixels where the face is proportional: a chart's rows meet without the gap its blocks leave. */
const ROW_PIXELS = 18

const barsBox = (drawing: Drawing, part: Live) => {
  const { Box, Svg } = drawing.elements as Extract<Elements, { Svg: unknown }>
  const cells = (part.props.cells ?? []) as BarCell[]
  const peak = Math.round(Math.max(0, ...cells.map(cell => cell.fill)) * 100)
  return (
    <Box width={part.width} flexShrink={0} overflow="hidden">
      <Svg
        source={barsPicture(cells)}
        alt={tr().frame.chartAlt(cells.length, peak)}
        height={ROW_PIXELS * Number(part.props.rows ?? 1)}
      />
    </Box>
  )
}

/** The cells a button's chrome takes around its label where the row's name is a button (`isLabelOnly`): about two on
 * VS Code, and two more to keep it off what follows. */
const CHROME = 4

/** Off the terminal the face is proportional: a piece of text stands in a Box at least as wide as its cells, so that the
 * columns of a section line up as they do on the terminal. A number after spaces stands flush right, as its column reads. */
const span = (drawing: Drawing, text: string, draw: (core: string) => unknown) => {
  const { Box } = drawing.elements
  return (text.match(/ *[^ ]+(?: [^ ]+)* */g) ?? [text]).map(chunk => {
    const cells = widthOf(chunk)
    const lead = /^ */.exec(chunk)?.[0].length ?? 0
    const core = chunk.trim()
    const tail = cells - lead - widthOf(core)
    if (core === '') return <Box width={cells} flexShrink={0} />
    if (lead > 0 && /^[\p{N}+\-−$]/u.test(core))
      return (
        <Box minWidth={cells} flexShrink={0} justifyContent="flex-end">
          {draw(core) as never}
          {tail > 0 ? <Box width={tail} flexShrink={0} /> : null}
        </Box>
      )
    return (
      <Box minWidth={cells} flexShrink={0}>
        {lead > 0 ? <Box width={lead} flexShrink={0} /> : null}
        {draw(core) as never}
      </Box>
    )
  })
}

export const pieces = (drawing: Drawing, given: Row, key = '', id = key) => {
  const { Box, Text, Button } = drawing.elements
  const isLabels = isLabelOnly(drawing)
  const isDesktop = drawing.render.surface === 'desktop' && !drawing.env.faulted.has(SIGN_CELLS)
  // Where the name becomes a button with chrome, the row gives up the cells the chrome takes, so that it still fits.
  const name = key !== '' && isLabels ? given.findIndex(piece => !isLive(piece) && /[\p{L}]/u.test(piece.text)) : -1
  const named = name >= 0 ? given[name] : undefined
  const nameText = named && !isLive(named) ? named.text : ''
  // The cells the chip needs past its piece of the row, which the row gives up at its end: the same on every row whose name
  // leaves a space in its piece (a padded column), so that the next column still starts at one place.
  const nameCells = [...nameText.replace(/^[^\p{L}\p{N}]*/u, '')].length
  const need = name < 0 ? 0 : Math.max(CHROME - 1, [...nameText.trim().replace(/^[^\p{L}\p{N}]*/u, '')].length + CHROME - nameCells)
  const row = need > 0 ? shortenRow(given, need, name, true) : given
  const isPressed = key !== '' && !isLabels
  const out: unknown[] = []
  let buttonCount = 0
  let run: Seg[] = []
  const textOf = (piece: Seg, text: string) => (
    <Text color={piece.color} {...(piece.bold ? { bold: true } : {})} {...(piece.back ? { backgroundColor: piece.back } : {})}>
      {text}
    </Text>
  )
  // Off the terminal a sign the face lacks (a bar's square, a chart's eighth, an icon) is drawn from another, wider face and
  // pushes the rest of its row off: each sign of a piece of art stands in a cell of its own, as the engine advises.
  // The desktop app draws in a monospaced face of its own, which may lack these signs too: there a run of signs alone
  // (an icon, a bar, a chart) stands in cells, and words stay text, as on the terminal.
  const isCelled = (piece: Seg) => isLabels || (isDesktop && piece.text.trim() !== '' && !/[\p{L}\p{N}]/u.test(piece.text))
  const textsOf = (piece: Seg) =>
    isCelled(piece)
      ? gridParts(piece.text).flatMap(part =>
          part.isCell
            ? [
                <Box width={1} flexShrink={0} {...(part.isClipped ? { overflow: 'hidden' as const } : {})}>
                  {textOf(piece, part.text)}
                </Box>,
              ]
            : span(drawing, part.text, core => textOf(piece, core)),
        )
      : [textOf(piece, piece.text)]
  let hasNameButton = false
  /** The row's name (its first piece with a word) as the chip that takes the row's press; what stands before its first word
   * (a branch of the agents' tree) and the spaces after it stay text. */
  const nameButton = (piece: Seg) => {
    hasNameButton = true
    const before = /^[^\p{L}\p{N}]*/u.exec(piece.text)?.[0] ?? ''
    const name = piece.text.slice(before.length).trimEnd()
    // The chip stands in the cells of the name and the spaces after it, and those the row gave up: the next column
    // starts where it does on the other rows.
    const cells = widthOf(piece.text) - widthOf(before) + need
    return [
      ...(before ? textsOf({ ...piece, text: before }) : []),
      <Box minWidth={cells} flexShrink={0}>
        {/* Not `plain`: with chrome, as a button looks at once (a plain one VS Code draws as a link). */}
        <Button key={key} label={name} onPress={() => drawing.env.press(id)} />
      </Box>,
    ]
  }
  const flush = () => {
    if (run.length === 0) return
    const isNamed = key !== '' && isLabels && !hasNameButton
    const named = isNamed ? run.findIndex(piece => /[\p{L}]/u.test(piece.text)) : -1
    const texts = run.flatMap((piece, index) => (index === named ? nameButton(piece) : textsOf(piece)))
    buttonCount += 1
    const label =
      run
        .map(piece => piece.text)
        .join('')
        .trim() || key
    out.push(
      isPressed ? (
        <Button key={buttonCount === 1 ? key : `${key}:${buttonCount}`} plain label={label} onPress={() => drawing.env.press(id)}>
          {texts}
        </Button>
      ) : (
        <Box flexShrink={0} {...(isLabels ? { flexWrap: 'nowrap' as const } : {})}>
          {texts}
        </Box>
      ),
    )
    run = []
  }
  for (const piece of row) {
    if (isLabels && isLive(piece) && piece.live === 'bars') {
      flush()
      out.push(barsBox(drawing, piece))
      continue
    }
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
  // Framed by the surface (`isFramedBySurface`): the Box's border stands where the sides were, two cells narrower.
  if (isFramedBySurface(panel.drawing))
    return (
      <Box width={width - 2} flexWrap="nowrap">
        <Box width={padding} flexShrink={0}>
          {mark as never}
        </Box>
        <Box width={innerWidth} flexShrink={0} overflow="hidden">
          {content as never}
        </Box>
        <Box width={padding} flexShrink={0} />
      </Box>
    )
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
  panel.isBare ? panel.width - widthOf(title) - 5 : panel.width - 2 * panel.padding - widthOf(title) - 7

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
  // A name longer than its room, as a translation can be, is cut: the heading never runs past the frame.
  title = cut(title, width - 2 * padding - 5 - rightWidth)
  const fill = Math.max(0, width - 2 * padding - widthOf(title) - 5 - rightWidth)
  const [start, end] = headingCorners(isWave, isFirst)
  const tail = [...(right.length > 0 ? [seg(' '), ...right, seg(' ')] : [seg('─', EDGE)]), seg(ending(panel, end), EDGE)]
  if (isFramedBySurface(panel.drawing)) {
    // The first row of the section's own box: the name at the left, what it sums up at the right. No wrap: off the
    // terminal a row of Boxes wraps.
    const row = (
      <Box width={width - 2} flexWrap="nowrap">
        {pieces(panel.drawing, [seg(' '.repeat(padding), EDGE), seg(`${icon} `, color), seg(`${title} `, color, true)])}
        <Box flexGrow={1} />
        {pieces(panel.drawing, right.length > 0 ? [...right, seg(' '.repeat(padding))] : [])}
      </Box>
    )
    panel.headings.set(row, color)
    return row
  }
  const row = (
    <Box width={isWave ? width - 2 : width}>
      {pieces(panel.drawing, [
        seg(`${start}${'─'.repeat(padding - 1)} `, EDGE),
        seg(`${icon} `, color),
        seg(`${title} `, color, true),
        seg('─'.repeat(fill), EDGE),
        ...tail,
      ])}
    </Box>
  )
  panel.headings.set(row, color)
  return row
}

export const crest = (panel: Panel, { title, icon, color, right }: Head, ring: Ring, offset: number) => {
  const { Box } = panel.drawing.elements
  const { width, padding } = panel
  const from = padding + 3
  const rightWidth = right.length > 0 ? lengthOf(right) + 2 : 0
  const to = Math.max(from, width - padding - rightWidth)
  title = cut(title, to - from - 1)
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

type Switch = { name: keyof Switches; word: string; on: string; off: string }

const SWITCHES = (): Switch[] => [
  { name: 'notifications', word: tr().frame.notify, on: ICON.notifyOn, off: ICON.notifyOff },
  { name: 'sound', word: tr().frame.sound, on: ICON.soundOn, off: ICON.soundOff },
]

/** A switch says what it is and, when off, that it is: `✉ notify`, `♪ sound off`. */
export const switchText = (item: Switch, isOn: boolean, fit: Exclude<Fit, 'none'>) => {
  const sign = isOn ? item.on : item.off
  const words = isOn ? item.word : tr().frame.off(item.word)
  if (fit === 'named') return words
  return fit === 'signs' ? sign : `${sign} ${words}`
}

/** The fewest cells of the rule left of the buttons before the switches give up their words. */
const LEAST_RULE = 4
const SWITCH_GAP = 2

const switchesWidth = (switches: Switches | null, fit: Exclude<Fit, 'none'>) =>
  switches ? SWITCHES().reduce((sum, item) => sum + lengthOf([seg(switchText(item, switches[item.name], fit))]) + SWITCH_GAP, 0) : 0

/** The richest form that leaves `least` cells of the room, else nothing: `forms` from the richest down. */
const fitOf = (switches: Switches | null, room: number, least: number, forms: Exclude<Fit, 'none'>[]): Fit =>
  forms.find(form => room - switchesWidth(switches, form) >= least) ?? 'none'

/** `named`: the words alone, where the editor's face draws a button as a name. */
type Fit = 'words' | 'signs' | 'named' | 'none'

/** The switches by the legend, each a button that flips it; nothing where notifications are off or there is no room. */
const switchButtons = (panel: Panel, fit: Fit): unknown[] => {
  const { Button, Text } = panel.drawing.elements
  const { switches, env } = panel.drawing
  const { Box } = panel.drawing.elements
  if (!switches || fit === 'none') return []
  return SWITCHES().flatMap(item => {
    const isOn = switches[item.name]
    const text = switchText(item, isOn, fit)
    // A plain button is as wide as its label: the label is what it shows.
    return [
      <Button key={`switch-${item.name}`} plain label={text} onPress={() => env.flip?.(item.name)}>
        <Text color={isOn ? LABEL : QUIET}>{text}</Text>
      </Button>,
      // A gap of cells, not of spaces, which a proportional face would narrow.
      <Box key={`switch-gap-${item.name}`} width={SWITCH_GAP} flexShrink={0} />,
    ]
  })
}

export const bottomOf = (panel: Panel, ring: Ring | null, offset: number) => {
  const { Box, Text, Button } = panel.drawing.elements
  const { width, padding } = panel
  const { switches } = panel.drawing
  if (isFramedBySurface(panel.drawing)) {
    if (!panel.hasLegend) return null
    const hint = ` ${panel.drawing.unfolded === LEGEND ? tr().frame.hideLegend : tr().frame.legend}`
    return (
      <Box width={width} justifyContent="flex-end" paddingRight={padding}>
        {switchButtons(panel, fitOf(switches, width - 2 * padding - widthOf(hint) - 1, 0, ['named'])) as never}
        <Button key={LEGEND} plain label={tr().frame.legend} onPress={() => panel.drawing.env.press(LEGEND)}>
          <Text color={QUIET}>{`${ICON.legend}${hint}`}</Text>
        </Button>
      </Box>
    )
  }
  if (panel.hasLegend) {
    const hint = ` ${panel.drawing.unfolded === LEGEND ? tr().frame.hideLegend : tr().frame.legend}`
    const bare = width - padding - widthOf(hint) - 4
    const fit = fitOf(switches, bare, LEAST_RULE, ['words', 'signs'])
    const rule = Math.max(0, bare - (fit === 'none' ? 0 : switchesWidth(switches, fit)))
    return (
      <Box width={width}>
        {waveBit(panel, ring, offset, rule + 1, `╰${'─'.repeat(rule)}`, 'first')}
        <Text> </Text>
        {switchButtons(panel, fit) as never}
        <Button key={LEGEND} plain label={tr().frame.legend} onPress={() => panel.drawing.env.press(LEGEND)}>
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
  <drawing.elements.Box flexDirection="column" width={width} flexShrink={0} mono>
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
  const rows = [...built.body, ...Array.from({ length: Math.max(0, height - built.body.length) }, () => built.inside(<Text> </Text>))]
  if (isFramedBySurface(drawing)) {
    // Each section in a box the surface frames, as its face would never line up a frame drawn in characters.
    const sections = rows.reduce<unknown[][]>((out, row) => {
      if (headings.has(row) || out.length === 0) out.push([row])
      else out[out.length - 1]?.push(row)
      return out
    }, [])
    return (
      <Box flexDirection="column" rowGap="xs" width={width} flexShrink={0} mono>
        {sections.map(section => (
          <Box flexDirection="column" borderStyle="round" borderColor={headings.get(section[0]) ?? EDGE} width={width} flexShrink={0}>
            {section as never}
          </Box>
        ))}
        {built.bottomOf(null, offset) as never}
      </Box>
    )
  }
  if (!drawing.isWave) {
    return (
      <Box flexDirection="column" width={width} flexShrink={0} mono>
        {rows as never}
        {built.bottomOf(null, offset) as never}
      </Box>
    )
  }
  const ring = { width: frameWidth, rows: rows.length - 1 }
  const joints = rows.slice(1).flatMap((row, index) => (headings.has(row) ? [index] : []))
  return (
    <Box flexDirection="column" width={width} flexShrink={0} mono>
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
