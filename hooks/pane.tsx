import type { EngineInterface } from 'claude-code'

import { agentsShown, jobOfCard, jobsOfCodex, tableOf } from './agents'
import { alertItems } from './alerts'
import { chartRows, spanWord } from './charts'
import { faultKey, inputTotal } from './core'
import { sessionStart } from './deck'
import { LEGEND, TITLE, bottomOf, crest, drawn, drawnBare, drawnElements, headRoom, heading, inside, isFramedBySurface, isLabelOnly, line, pieces, stretch } from './frame'
import type { Built, Drawing, Env, Head, Panel, Render } from './frame'
import { gridOf, planOf } from './grid'
import { lastLogRows, legendRows } from './legend'
import { waveOf } from './live'
import { CLAUDE, EDGE, ICON, iconsFor, QUIET, setLook, UNITY } from './look'
import { machineRows } from './machine'
import { columns, isRunningJob, jobRows, rowOf, sectionsOf, unfold } from './sections'
import type { Name, Section } from './sections'
import { contextItem, gitItem, limitItems, working } from './session'
import { fitRow, LEAD_WIDTH, lengthOf, present, seg, widthOf } from './row'
import type { Item } from './row'
import { getDotnet, getOpen, getSnap, getSwitches, readDeck } from './store'
import { tr } from './text'

export type { Env } from './frame'

export const PANE = 'wavedeck'

/** From this width two panels stand side by side: a wider one would only stretch its gaps. */
const WIDE = 125

const ALL_SECTIONS: Name[] = ['deck', 'agents', 'codex', 'unity', 'computer', 'log']

const MOST_INLINE_ROWS = 7
const MOST_LOG_LINES = 9
const TALL_CHART_HEIGHT = 6
const SHORT_CHART_HEIGHT = 4
const LEAST_CHART_HEIGHT = 3

type Elements = Drawing['elements']

/** Columns apply when docked beside the transcript, rows when seated inline above the prompt. */
export function openPane($: EngineInterface, columns: number) {
  return $.ui.open({ id: PANE, title: TITLE, columns, rows: 8 })
}

const panelOf = (drawing: Drawing, width: number, padding: number, innerWidth: number, hasLegend: boolean, isBare: boolean): Panel => ({
  drawing,
  width,
  padding,
  innerWidth,
  grid: gridOf(innerWidth),
  table: tableOf([...drawing.jobs, ...drawing.codexJobs], drawing.now, innerWidth),
  alerts: alertItems(drawing.deck, drawing.snap, drawing.alertRuns, drawing.now, innerWidth),
  hasLegend,
  isBare,
  headings: new Map(),
  mostDetails: Infinity,
  hasOpenRow: false,
})

const framedPanel = (drawing: Drawing, width: number, hasLegend: boolean) => {
  const padding = width >= 60 && gridOf(width - 6).isTwo === gridOf(width - 4).isTwo ? 2 : 1
  return panelOf(drawing, width, padding, width - 2 - 2 * padding, hasLegend, false)
}

const barePanel = (drawing: Drawing, width: number) => panelOf(drawing, width, 0, width, false, true)

const built = (panel: Panel, body: unknown[], first: Head | null): Built => ({
  body,
  crest: (ring, offset) => (first ? crest(panel, first, ring, offset) : null),
  bottomOf: (ring, offset) => bottomOf(panel, ring, offset),
  inside: content => inside(panel, content),
  headings: panel.headings,
  width: panel.width,
})

const bareHeading = (panel: Panel, { title, icon, color, right }: Head) => {
  const { drawing, width } = panel
  const tail = right.length > 0 ? [seg(' '), ...right] : []
  const rightWidth = right.length > 0 ? lengthOf(right) + 1 : 0
  if (!drawing.isWave && isLabelOnly(drawing))
    return (
      <drawing.elements.Box width={width} flexWrap="nowrap">
        {pieces(drawing, [seg(`${icon} `, color), seg(`${title} `, color, true)])}
        {stretch(drawing)}
        {pieces(drawing, tail)}
      </drawing.elements.Box>
    )
  if (!drawing.isWave) {
    const rule = seg('─'.repeat(Math.max(0, width - widthOf(title) - 3 - rightWidth)), EDGE)
    return pieces(drawing, [seg(`${icon} `, color), seg(`${title} `, color, true), rule, ...tail])
  }
  const ring = { width, rows: 0 }
  const to = width - rightWidth
  return pieces(drawing, [seg(`${icon} `, color), waveOf('top', 2, Math.max(1, to - 2), ring, color, { words: `${title} ` }), ...tail])
}

/**
 * Above the prompt every row is spent on what a glance needs, most urgent first: what needs the person,
 * the context and the 5-hour limit side by side, the week (or a gateway's spend) beside git, then the work
 * that runs. The computer speaks here only through an alert. More running work than fits is counted, not cut.
 */
const inlinePanel = (panel: Panel): Built => {
  const { drawing } = panel
  const { Box } = drawing.elements
  const { deck, snap, now } = drawing
  const context = contextItem(deck, panel.grid, snap?.trend)
  const limits = limitItems(deck, panel.grid, now)
  const git = snap?.place ? gitItem(snap.place, panel.grid.half - LEAD_WIDTH) : null
  const week = limits.sevenDays ?? limits.spend
  const gauges = panel.grid.isTwo
    ? columns(panel, { left: present([context, week]), right: present([limits.fiveHours, git]) })
    : present([context, limits.fiveHours, week, git]).flatMap(item => rowOf(panel, item))
  const alerts = panel.alerts.slice(0, 2).flatMap(item => rowOf(panel, item))
  const room = Math.max(0, MOST_INLINE_ROWS - alerts.length - gauges.length)
  const jobs = [...drawing.jobs, ...drawing.codexJobs].filter(isRunningJob)
  const shownJobs = jobs.length > room ? jobs.slice(0, Math.max(0, room - 1)) : jobs
  const hidden = jobs.length - shownJobs.length
  const more = hidden > 0 && room > 0 ? [inside(panel, pieces(drawing, [seg(tr().commands.moreRunning(hidden), QUIET)]))] : []
  // A widget (the desktop app's small form of a minimized pane) keeps to the rows it is given, its heading among them.
  const isWidget = drawing.render.props.placement === 'widget'
  const most = isWidget ? Math.max(0, Math.min(MOST_INLINE_ROWS, drawing.room - 1)) : MOST_INLINE_ROWS
  const rows = [...alerts, ...gauges, ...shownJobs.flatMap(job => jobRows(panel, job)), ...more].slice(0, most)
  const top: Head = { title: TITLE, icon: ICON.wavedeck, color: CLAUDE, right: working(drawing.deck, drawing.now, headRoom(panel, TITLE)) }
  return { ...built(panel, [<Box width={panel.width}>{bareHeading(panel, top)}</Box>, ...rows], top), bottomOf: () => null }
}

/** The legend gives way to the first section: it keeps what is left of the room, with its heading and the blank row before it. */
const legendBody = (panel: Panel, sections: Section[]) => {
  const { drawing } = panel
  if (!panel.hasLegend || drawing.unfolded !== LEGEND) return []
  const first = sections.reduce<Section | undefined>((best, section) => (best && best.rank <= section.rank ? best : section), undefined)
  const room = Math.max(0, drawing.room - (first ? first.lean.length + 2 : 1) - 2)
  const span = panel.table.lane > 0 ? spanWord(panel.table, drawing.now) : ''
  return legendRows(panel.innerWidth, span, drawing.snap?.codex != null)
    .slice(0, room)
    .map((row, index) => unfold(panel, `legend-${index}`, fitRow(row, panel.innerWidth), index, ''))
}

const chartsOf = (panel: Panel, sections: Section[], plan: ReturnType<typeof planOf>) => {
  const { drawing } = panel
  const stack = panel.grid.isTwo ? 1 : 2
  const isRoomy = sections.some((section, index) => section.name === 'computer' && !plan.isLean[index])
  const tallest = drawing.width >= WIDE ? TALL_CHART_HEIGHT : SHORT_CHART_HEIGHT
  const height = isRoomy ? Math.min(tallest, Math.floor(plan.spare / stack)) : 0
  if (!drawing.snap || height < LEAST_CHART_HEIGHT) return []
  return columns(panel, chartRows(drawing.snap, panel.grid, height, isFramedBySurface(drawing)))
}

type Extras = { charts: unknown[]; entries: Item[]; logLines: number }

const rowsShown = (panel: Panel, section: Section, isLean: boolean, { charts, entries, logLines }: Extras): unknown[] => {
  const { snap } = panel.drawing
  if (isLean) return section.lean
  if (snap && charts.length > 0 && section.name === 'computer') {
    return [...columns(panel, machineRows(snap, panel.grid, true)), ...charts]
  }
  if (section.name === 'log') return lastLogRows(entries, logLines).flatMap(item => rowOf(panel, item))
  return section.full
}

/** The frame is always closed: its bottom line has the last row, whatever the rows above need. */
const closeBody = (panel: Panel, body: unknown[]) => {
  if (body.splice(Math.max(1, panel.drawing.room - 1)).length > 0 && body.length > 0) {
    body[body.length - 1] = line(panel, [seg(`… ${tr().commands.tooLow}`, QUIET)])
  }
}

const fullPanel = (panel: Panel, names: Name[], matchHeight: number): Built => {
  const { drawing } = panel
  const { Text } = drawing.elements
  const { sections, entries } = sectionsOf(panel, names)
  const legend = legendBody(panel, sections)
  const free = drawing.room - (legend.length > 0 ? legend.length + 2 : 0)
  const plan = planOf(
    sections.map(({ full, lean, rank, gap, isLive }) => ({ full: full.length, lean: lean.length, rank, gap, isLive })),
    free,
  )
  const used = free - plan.spare
  const charts = chartsOf(panel, sections, plan)
  const spare = Math.max(0, plan.spare - charts.length)
  const logLines = 3 + Math.min(spare, matchHeight > 0 ? Math.max(0, matchHeight - used) : MOST_LOG_LINES)
  const blank = () => inside(panel, <Text> </Text>)
  // Off the terminal each section has its own box, and the boxes stand apart by themselves.
  const hasAir = plan.hasAir && !isFramedBySurface(drawing)
  const body: unknown[] = []
  let top: Head | null = null
  sections.forEach((section, index) => {
    if (plan.isHidden[index]) return
    const isHeadOnly = plan.isHeadOnly[index] ?? false
    const rows = isHeadOnly ? [] : rowsShown(panel, section, plan.isLean[index] ?? false, { charts, entries, logLines })
    if (rows.length === 0 && !isHeadOnly) return
    if (body.length > 0 && hasAir) body.push(blank())
    top ??= section
    const hasGap = section.gap && plan.hasAir && rows.length > section.gap
    const spaced = hasGap ? [...rows.slice(0, section.gap), blank(), ...rows.slice(section.gap)] : rows
    body.push(heading(panel, section, body.length === 0), ...spaced)
  })
  if (legend.length > 0) {
    const legendHead: Head = { title: tr().commands.legend, icon: ICON.legend, color: UNITY, right: [] }
    body.push(...(hasAir ? [blank()] : []), heading(panel, legendHead, body.length === 0), ...legend)
  }
  closeBody(panel, body)
  return built(panel, body, top)
}

async function drawingOf($: EngineInterface, render: Render, surfaceElements: Elements, env: Env): Promise<Drawing> {
  const elements = drawnElements(render.surface, surfaceElements)
  const [deck, snap, open, dotnet, now, switches] = await Promise.all([
    readDeck($), getSnap($), getOpen($), getDotnet($), $.clock.now(), getSwitches($),
  ])
  const codex = snap?.codex ?? null
  const { shown, hidden } = agentsShown(deck.agents)
  const unityRun = snap?.unity?.test ?? null
  const keptDotnet = dotnet && dotnet.at >= sessionStart(deck) ? dotnet : null
  return {
    render,
    elements,
    env,
    deck,
    snap,
    now,
    hidden,
    unfolded: open.row,
    width: Math.max(24, render.props.bodyColumns),
    room: render.props.scroll?.bodyRows ?? 40,
    // While Claude waits on the person the turn runs on, but the frame rests: the yellow heading speaks.
    isWave: deck.main.isRunning && !deck.main.waiting && !env.isStill && 'Client' in elements && !env.faulted.has(faultKey(render.surface, 'wave.tsx')),
    jobs: shown.map(card => jobOfCard(card, inputTotal(deck.main.input))),
    codexJobs: codex ? jobsOfCodex(codex.runs) : [],
    runs: [unityRun, dotnet].filter(run => run !== null),
    alertRuns: [unityRun, keptDotnet].filter(run => run !== null),
    keys: new Map(),
    switches: env.isNotifying ? switches : null,
  }
}

export async function paint($: EngineInterface, render: Render, elements: Elements, env: Env) {
  const { Box, Text } = elements
  const drawing = await drawingOf($, render, elements, env)
  // After the last await: from here the drawing is built at once, so another surface drawing meanwhile cannot change the set.
  if (env.icons) setLook({ icons: iconsFor(render.surface, env.icons) })
  const { width } = drawing
  const isWidget = render.props.placement === 'widget'
  const isInline = render.props.placement === 'inline' || isWidget
  // A widget is a glance at a minimized pane: drawn still, as nothing there asks for the eye.
  if (isWidget) Object.assign(drawing, { env: { ...drawing.env, isStill: true }, isWave: false })
  if (isInline) return drawnBare(drawing, inlinePanel(barePanel(drawing, width)))
  if (width < WIDE) return drawn(drawing, fullPanel(framedPanel(drawing, width, true), ALL_SECTIONS, 0))
  const side = Math.floor((width - 1) / 2)
  const left = fullPanel(framedPanel(drawing, side, false), ['deck', 'unity', 'computer'], 0)
  const right = fullPanel(framedPanel(drawing, width - 1 - side, true), ['agents', 'codex', 'log'], left.body.length + 1)
  const height = Math.max(left.body.length, right.body.length)
  return (
    <Box width={width} mono>
      {drawn(drawing, left, height, 0, width)}
      <Text> </Text>
      {drawn(drawing, right, height, side + 1, width)}
    </Box>
  )
}
