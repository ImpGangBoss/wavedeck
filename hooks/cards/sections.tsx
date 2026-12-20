import { advisorItem, axisStart, codexHead, codexRows, endedAgo, geminiHead, geminiRows, hasLane, jobItem, otherRows, tableOf, toolInk, unityHead } from '../agents'
import type { Job } from '../agents'
import { activity, chartFaces, logTrend, spanWord } from '../charts'
import type { ChartFace, ChecksFace, FactFace, GaugeFace, LogFace, TestFace } from '../face'
import { gridOf } from '../grid'
import { idleItem } from '../idle'
import { lastLogRows, logItems } from '../log'
import { otherModels, when } from '../limits'
import { COLORS, ICON, QUIET } from '../look'
import { machineRows } from '../machine'
import { checkItem, testItem } from '../results'
import { flat, hhmm, isLive, mix, present, seg, tokens, took } from '../row'
import type { Columns, Ink, Item, Row } from '../row'
import { contextItem, limitItems, sessionRows } from '../session'
import { tr } from '../text'
import {
  area, card, cell, cellsFor, clock, clockWidth, details, dot, EDGE, grow, hairline, heading, icon, inks, inset, lane, meter, numberInk, openMark,
  pxOf, quietLine, ring, row, rowText, ROW_PX, segs, shortPaths, strip, text,
} from './kit'
import type { Kit } from './kit'
import type { Share } from './pictures'

/** The builders of the items ask for the terminal's grid. The cards read only what an item says, so one grid serves all widths. */
const GRID = gridOf(83)

export type Faced<F> = Item & { face: F }

const faced = <K extends NonNullable<Item['face']>['kind']>(items: (Item | null)[], kind: K) =>
  present(items).filter((item): item is Faced<Extract<NonNullable<Item['face']>, { kind: K }>> => item.face?.kind === kind)

export const isRunning = (job: Job) => job.state === 'running'

const elementsOf = (kit: Kit) => kit.drawing.elements as any

/** Parts of one line, each as wide as the others. */
const beside = (kit: Kit, parts: unknown[]) => {
  const { Box } = elementsOf(kit)
  return (
    <Box>
      {parts.map((part, index) => (
        <Box key={`part-${index}`} flexDirection="column" flexGrow={1} flexShrink={1} width="0%">
          {part as never}
        </Box>
      ))}
    </Box>
  )
}

const inRows = <T,>(items: T[], perRow: number): T[][] =>
  items.length === 0 ? [] : [items.slice(0, perRow), ...inRows(items.slice(perRow), perRow)]

// ---------------------------------------------------------------- gauges

export const shareOf = (face: GaugeFace): Share => {
  if (face.isQuiet) return { pct: face.pct, mark: face.mark, ink: inks().quiet }
  // Where the window has a pace, yellow is for what is used ahead of it, not for a high number late in the window.
  const hasPace = face.mark !== null && !face.isTooEarly
  const ink = face.ink === COLORS.bad || !hasPace ? face.ink : face.own
  return { pct: face.pct, mark: face.mark, ink, ...(face.ink === COLORS.bad || !hasPace ? {} : { over: COLORS.warn }) }
}

const altOf = (face: GaugeFace) => {
  const pct = Math.round(face.pct)
  const name = face.owner ? `${face.owner} ${face.name}` : face.name
  return face.mark === null ? tr().cards.share(name, pct) : tr().cards.shareAtTime(name, pct, Math.round(face.mark))
}

/** The words under a number from the longest to the shortest: `until Sun 16:40`, `→ Sun 16:40`, `Sun 16:40`; `298k / 400k`, `298k`. */
const formsOf = (face: GaugeFace): [string, string, string] => {
  const whole = rowText(face.detail).trim()
  if (whole.includes('≈')) return [whole, whole, whole.slice(whole.indexOf('≈'))]
  if (!whole.startsWith(ICON.reset)) return [whole, whole, whole.split(' / ')[0] ?? whole]
  const time = whole.slice(ICON.reset.length).trim()
  return [tr().cards.until(time), whole, time]
}

/** The words of gauges that stand together, all in the longest form that fits each of them: one way to say one thing. */
export const detailsOf = (faces: GaugeFace[], room: number): string[] => {
  const forms = faces.map(formsOf)
  const isResets = faces.map(face => rowText(face.detail).trim().startsWith(ICON.reset))
  const formFor = (isReset: boolean) =>
    [0, 1, 2].find(form => forms.every((words, index) => isResets[index] !== isReset || pxOf(words[form] ?? '', 'caption') <= room)) ?? 2
  const [times, amounts] = [formFor(true), formFor(false)]
  return forms.map((words, index) => words[isResets[index] ? times : amounts] ?? '')
}

const LEAST_TILE = 112

/** The words under a number: quiet, but for how long a limit that runs out still lasts. */
const detailInk = (face: GaugeFace): Ink => {
  const [first] = face.detail
  return first && !isLive(first) && (first.color === COLORS.warn || first.color === COLORS.bad) ? first.color : inks().quiet
}

const ringSize = (width: number) => (width >= 150 ? 48 : 38)
/** Beside the ring: without the gap, the row's border and its left end. The words are counted a little wide, so this is a little less. */
const tileRoom = (width: number) => width - ringSize(width) - (width >= 150 ? 22 : 17)

/** What runs out has a sign beside its name: not every eye tells its colour. */
const alarm = (kit: Kit, share: Share) => (share.ink === COLORS.bad || share.ink === COLORS.warn ? icon(kit, 'alert', share.ink, 12) : null)

const tile = (kit: Kit, item: Faced<GaugeFace>, width: number, detail: string) => {
  const { Box, Text } = elementsOf(kit)
  const { face } = item
  const share = shareOf(face)
  const colors = inks()
  const size = ringSize(width)
  return row(kit, item, { label: altOf(face), air: 0.6, hasOwnMark: true, ownEnd: 0 }, named => (
    <Box gap={width >= 150 ? 'md' : 'sm'} alignItems="center" flexGrow={1} minWidth={0}>
      {ring(kit, share, size, altOf(face)) as never}
      <Box flexDirection="column" flexGrow={1} flexShrink={1} width="0%" alignItems="flex-start">
        <Box gap="xs" alignItems="center" minWidth={0}>
          {named(text(kit, face.name, { color: colors.label, size: 'footnote' })) as never}
          {alarm(kit, share) as never}
          {openMark(kit, item) as never}
        </Box>
        {text(
          kit,
          [
            <Text key="number" size="title" weight="semibold" color={numberInk(share, face.isQuiet)}>{String(Math.round(face.pct))}</Text>,
            <Text key="percent" size="footnote" color={colors.quiet}>%</Text>,
          ],
          { isWhole: true },
        ) as never}
        {text(kit, detail, { color: detailInk(face), size: 'caption' }) as never}
      </Box>
    </Box>
  ))
}

type BarColumns = { name: number; detail: number; words: string[] }

/** The columns of gauges drawn as bars one under the other: each starts and ends where the others do. */
const columnsOf = (faces: GaugeFace[], room: number): BarColumns => {
  const name = cellsFor(faces.map(face => face.name), 'footnote') + (faces.some(face => [COLORS.bad, COLORS.warn].includes(shareOf(face).ink)) ? 2 : 0)
  const words = detailsOf(faces, room * 0.3)
  return { name, detail: room >= 190 ? cellsFor(words, 'caption') : 0, words }
}

const bar = (kit: Kit, item: Faced<GaugeFace>, columns: BarColumns, detail: string) => {
  const { Box } = elementsOf(kit)
  const { face } = item
  const share = shareOf(face)
  const colors = inks()
  return row(kit, item, { label: altOf(face), air: 0.35 }, named => (
    <Box gap="md" alignItems="center" flexGrow={1} minWidth={0}>
      {cell(kit, columns.name, <Box gap="xs" alignItems="center">{named(text(kit, face.name, { color: colors.label, size: 'footnote' })) as never}{alarm(kit, share) as never}</Box>) as never}
      {meter(kit, share, altOf(face)) as never}
      {cell(kit, 4, text(kit, `${Math.round(face.pct)}%`, { color: numberInk(share, face.isQuiet), size: 'footnote', weight: 'semibold', isWhole: true }), true) as never}
      {columns.detail > 0
        ? (cell(kit, columns.detail, text(kit, detail, { color: detailInk(face), size: 'caption', isWhole: true }), true) as never)
        : null}
    </Box>
  ))
}

/** `all` are the gauges these share their columns and the form of their words with. */
const bars = (kit: Kit, items: Faced<GaugeFace>[], all = items) => {
  const columns = columnsOf(all.map(item => item.face), kit.px)
  return items.flatMap(item => [bar(kit, item, columns, columns.words[all.indexOf(item)] ?? ''), ...details(kit, [item])])
}

const NARROW = 46
const WIDE_CARD = 70

const gauges = (kit: Kit, items: Faced<GaugeFace>[]) => {
  if (items.length === 0) return [quietLine(kit, tr().cards.noReading)]
  const perRow = [items.length, Math.ceil(items.length / 2)].find(count => (kit.px + ROW_PX) / count >= LEAST_TILE)
  if (kit.columns < NARROW || perRow === undefined) return bars(kit, items)
  const width = (kit.px + ROW_PX) / perRow
  const words = detailsOf(items.map(item => item.face), tileRoom(width))
  return inRows(items, perRow).flatMap(line => [
    beside(kit, line.map(item => tile(kit, item, width, words[items.indexOf(item)] ?? ''))),
    ...details(kit, line),
  ])
}

/** The rings of another tool are smaller than the session's, and their numbers no louder than a name: Claude's own come first. */
const SMALL_RING = 30
/** Beside such a ring: without the gap, the row's border and its left end, and the number with the gap after it. */
const SMALL_TILE_ROOM = SMALL_RING + 21 + 44

const smallTile = (kit: Kit, item: Faced<GaugeFace>, detail: string) => {
  const { Box } = elementsOf(kit)
  const { face } = item
  const share = shareOf(face)
  const colors = inks()
  return row(kit, item, { label: altOf(face), hasOwnMark: true, ownEnd: 0 }, named => (
    <Box gap="md" alignItems="center" flexGrow={1} minWidth={0}>
      {ring(kit, share, SMALL_RING, altOf(face), 4) as never}
      <Box flexDirection="column" flexGrow={1} flexShrink={1} width="0%" alignItems="flex-start">
        <Box gap="xs" alignItems="center" minWidth={0}>
          {named(text(kit, face.name, { color: colors.label, size: 'footnote' })) as never}
          {alarm(kit, share) as never}
          {openMark(kit, item) as never}
        </Box>
        <Box gap="sm" alignItems="center" minWidth={0}>
          {text(kit, `${Math.round(face.pct)}%`, { color: numberInk(share, face.isQuiet), weight: 'semibold', isWhole: true }) as never}
          {text(kit, detail, { color: detailInk(face), size: 'caption' }) as never}
        </Box>
      </Box>
    </Box>
  ))
}

const LIMITS_PER_ROW = 2
/** From this width a tool's limits stand under the session's own: what it is at the left, 5 hours under 5 hours, 7 days under 7 days. */
const LEAST_COLUMN = 150
const COLUMNS = 3
const columnWidth = (kit: Kit) => (kit.px + ROW_PX) / COLUMNS
const hasColumns = (kit: Kit) => kit.columns >= NARROW && columnWidth(kit) >= LEAST_COLUMN

/** The limits of one kind of models, and the words that stand beside them. */
type Group = { said: string[]; items: Faced<GaugeFace>[] }

/** The short windows at the left and the long ones at the right, also where there is only one of them. */
const linesOf = (items: Faced<GaugeFace>[]) => {
  const [short, long] = [items.filter(item => item.face.icon !== 'days'), items.filter(item => item.face.icon === 'days')]
  return Array.from({ length: Math.max(short.length, long.length) }, (_, index) => [short[index], long[index]])
}

const whose = (kit: Kit, said: string[]) => {
  const { Box } = elementsOf(kit)
  return (
    <Box flexDirection="column" flexGrow={1} justifyContent="center" minWidth={0}>
      {said.map((words, index) => inset(kit, text(kit, words, index === 0 ? { color: inks().label, size: 'footnote', weight: 'medium' } : { color: inks().quiet, size: 'caption' }))) as never}
    </Box>
  )
}

const gaugesOf = ({ left, right }: Columns) => faced([...left, ...right], 'gauge')

/** What the other tools in use have left, under the session's own. */
const toolGroups = (kit: Kit): Group[] => {
  const { snap, now } = kit.drawing
  const [codex, gemini] = [snap?.codex ?? null, snap?.gemini ?? null]
  const saidOf = (notes: Row[]) => notes.slice(1).map(rowText).join(' · ')
  return [
    ...(codex ? [{ said: ['Codex', saidOf(codexHead(codex, 0).notes)], items: gaugesOf(codexRows(codex, now, GRID)) }] : []),
    ...(gemini
      ? [
          { said: ['Gemini', saidOf(geminiHead(gemini, 0).notes)], items: gaugesOf(geminiRows(gemini, now, GRID)) },
          { said: [otherModels()], items: gaugesOf(otherRows(gemini, now, GRID)) },
        ]
      : []),
  ]
}

const idleTools = (kit: Kit) =>
  faced([idleItem(kit.drawing, GRID)], 'idle').flatMap(item => [
    row(kit, item, { label: `${item.face.name}: ${rowText(item.face.tools)}`, air: 0.3 }, named => grow(kit, named(segs(kit, [seg(`${item.face.name}  `, QUIET), ...item.face.tools], { size: 'footnote' })))),
    ...details(kit, [item]),
  ])

const groupTitle = (kit: Kit, said: string[]) => inset(kit, text(kit, said.filter(Boolean).join(' · '), { color: inks().quiet, size: 'caption' }), { paddingTop: 0.4 })

const toolLimits = (kit: Kit, shown: Group[]) => {
  const all = shown.flatMap(group => group.items)
  const isInColumns = hasColumns(kit)
  const width = isInColumns ? columnWidth(kit) : (kit.px + ROW_PX) / LIMITS_PER_ROW
  const words = detailsOf(all.map(item => item.face), width - SMALL_TILE_ROOM)
  const tileOf = (item: Faced<GaugeFace> | undefined) => (item ? smallTile(kit, item, words[all.indexOf(item)] ?? '') : null)
  return shown.flatMap(({ said, items }) => {
    const title = isInColumns ? [] : [groupTitle(kit, said)]
    if (kit.columns < NARROW) return [...title, ...bars(kit, items, all)]
    return [
      ...title,
      ...linesOf(items).flatMap((line, index) => [
        beside(kit, [...(isInColumns ? [index === 0 ? whose(kit, said) : null] : []), ...line.map(tileOf)]),
        ...details(kit, present(line.map(item => item ?? null))),
      ]),
    ]
  })
}

// ---------------------------------------------------------------- the session

const MOST_CHECKS = 14
const FACT_RANK: FactFace['icon'][] = ['project', 'branch', 'cost', 'git']

const fact = (kit: Kit, item: Faced<FactFace>) => {
  const { Box } = elementsOf(kit)
  const { face } = item
  const colors = inks()
  return row(kit, item, { label: `${face.name}: ${rowText(face.value)}`, isInLine: true, air: 0.2 }, named => (
    <Box gap="sm" alignItems="center" minWidth={0}>
      {icon(kit, face.icon, colors.quiet) as never}
      {named(segs(kit, face.value, face.icon === 'git' ? { size: 'footnote' } : { isWhole: face.icon === 'cost' })) as never}
    </Box>
  ))
}

const checks = (kit: Kit, item: Faced<ChecksFace>) => {
  const { Box } = elementsOf(kit)
  const { face } = item
  const colors = inks()
  const isCalm = face.totals.ask === 0 && face.totals.deny === 0
  const words = isCalm ? face.words.slice(0, 1) : face.words.slice(0, Number(face.totals.ask > 0) + Number(face.totals.deny > 0))
  return row(kit, item, { label: `${face.name}: ${face.words.map(rowText).join(', ')}`, isInLine: true, air: 0.2 }, named => (
    <Box gap="sm" alignItems="center" minWidth={0}>
      {icon(kit, 'checks', face.totals.ask > 0 ? COLORS.warn : colors.quiet) as never}
      {strip(kit, face.recent.slice(-MOST_CHECKS)) as never}
      {words.map((word, index) => (index === 0 ? named(segs(kit, word, { size: 'footnote', isWhole: true })) : segs(kit, word, { size: 'footnote', isWhole: true }))) as never}
    </Box>
  ))
}

const advice = (kit: Kit, item: Faced<FactFace>) => {
  const { Box } = elementsOf(kit)
  const colors = inks()
  return row(kit, item, { label: item.face.name }, named => (
    <Box gap="sm" alignItems="center" flexGrow={1} minWidth={0}>
      {icon(kit, 'advisor', colors.quiet) as never}
      {named(text(kit, item.face.name, { color: colors.label, size: 'footnote', isWhole: true })) as never}
      {grow(kit, segs(kit, item.face.value, { size: 'footnote' })) as never}
    </Box>
  ))
}

export const gaugeItems = (kit: Kit) => {
  const { deck, snap, now } = kit.drawing
  const limits = limitItems(deck, GRID, now)
  return faced([contextItem(deck, GRID, snap?.trend), limits.fiveHours, limits.sevenDays, limits.spend], 'gauge')
}

export const sessionCard = (kit: Kit) => {
  const { Box } = elementsOf(kit)
  const { deck, snap, now, env, isWave } = kit.drawing
  const { left, right } = sessionRows(deck, snap, now, GRID)
  const facts = faced([...right, ...left], 'fact')
  const checked = faced([checkItem(deck, 83, GRID)], 'checks')
  const advised = faced(advisorItem(deck, env.advisorLabel), 'fact')
  // On a card of less than this the facts take two lines: the long name with the short cost leaves the other line to the rest.
  const inOrder = kit.columns < WIDE_CARD ? [...facts].sort((a, b) => FACT_RANK.indexOf(a.face.icon) - FACT_RANK.indexOf(b.face.icon)) : facts
  const line = [...inOrder.map(item => fact(kit, item)), ...checked.map(item => checks(kit, item))]
  const hasFacts = line.length + advised.length > 0
  const tools = toolGroups(kit).filter(group => group.items.length > 0)
  return card(
    kit,
    'session',
    [
      // Beside the limits of other tools the session's own say whose they are.
      ...(tools.length > 0 ? [groupTitle(kit, ['Claude'])] : []),
      ...gauges(kit, gaugeItems(kit)),
      ...toolLimits(kit, tools),
      ...idleTools(kit),
      ...(hasFacts ? [hairline(kit)] : []),
      ...(line.length > 0
        ? [
            <Box key="facts" flexWrap="wrap" alignItems="center" rowGap={0.2}>
              {line as never}
            </Box>,
          ]
        : []),
      ...details(kit, [...facts, ...checked]),
      ...advised.map(item => advice(kit, item)),
      ...details(kit, advised),
    ],
    { hasLight: isWave },
  )
}

// ---------------------------------------------------------------- work

/** `amount` is the part of `tokens` the number takes: the rings before it stand in a column too. */
type Lanes = { tool: number; from: number; time: number; tokens: number; amount: number; lane: string | null }

const CONTEXT_RING = 14
const CONTEXT_RING_CELLS = 2

/** The columns both tables of jobs share, and the moment their lanes begin. A narrow card has none: the names need the room. */
const lanesOf = (kit: Kit): Lanes => {
  const { allJobs: all, now } = kit.drawing
  const timeOf = (job: Job) => (job.state === 'running' ? clockWidth(job.startedAt, now) : took((job.endedAt ?? now) - job.startedAt).length)
  const longest = Math.max(0, ...all.map(job => (job.contextTokens > 0 ? tokens(job.contextTokens).length : 0)))
  const hasTokens = kit.columns >= NARROW && longest > 0
  const hasRings = all.some(job => job.contextPct !== null)
  return {
    tool: all.some(job => job.tool !== 'Claude') ? cellsFor(all.map(job => job.tool), 'footnote') : 0,
    from: axisStart(all, now),
    time: Math.max(5, ...all.filter(job => job.startedAt > 0).map(timeOf)),
    tokens: hasTokens ? longest + 1.5 + (hasRings ? CONTEXT_RING_CELLS : 0) : 0,
    amount: longest + 0.5,
    lane: kit.columns >= 72 ? '30%' : kit.columns >= NARROW ? '20%' : null,
  }
}

const stateInk = (job: Job): Ink =>
  ({ running: COLORS.good, done: inks().quiet, failed: COLORS.bad, stopped: inks().quiet })[job.state]

/** Work that is over steps back behind what runs. */
const laneInk = (job: Job): Ink => (job.state === 'running' || job.state === 'failed' ? stateInk(job) : mix(inks().quiet, COLORS.rail, 0.35))

/** The tokens of a job's context, beside a ring where it is known how full it is. */
const contextOf = (kit: Kit, { contextTokens, contextPct }: Job, lanes: Lanes) => {
  const { Box } = elementsOf(kit)
  const ink = inks().quiet
  const alt = tr().cards.share(tr().session.context, contextPct ?? 0)
  const amount = text(kit, contextTokens > 0 ? tokens(contextTokens) : '', { color: ink, size: 'footnote', isWhole: true })
  return (
    <Box width={lanes.tokens} flexShrink={0} alignItems="center" justifyContent="flex-end">
      {contextPct === null ? null : (ring(kit, { pct: contextPct, ink }, CONTEXT_RING, alt, 2.5) as never)}
      {cell(kit, lanes.amount, amount, true) as never}
    </Box>
  )
}

const jobRow = (kit: Kit, job: Job, lanes: Lanes) => {
  const { Box } = elementsOf(kit)
  const { now } = kit.drawing
  const colors = inks()
  const item = jobItem(job, tableOf(kit.drawing.allJobs, now, kit.columns), now)
  const runs = isRunning(job)
  const ink = stateInk(job)
  const hasTime = job.startedAt > 0
  const share = (at: number) => ((at - lanes.from) / Math.max(1, now - lanes.from)) * 100
  const ticks = runs && hasTime ? clock(kit, job.id, job.startedAt, lanes.time, { color: colors.text, size: 'body', isRight: true, row: item.more ? item.key : '' }) : null
  const time = hasTime ? took((job.endedAt ?? now) - job.startedAt) : ''
  const over = ticks ? (
    <Box position="absolute" top={0.15} right={lanes.tokens + EDGE}>
      {ticks as never}
    </Box>
  ) : null
  return row(kit, item, { label: `${job.name}, ${tr().cards[job.state === 'running' ? 'runsNow' : job.state]}`, over }, named => (
    <Box gap="md" alignItems="center" flexGrow={1} minWidth={0}>
      {job.depth > 0 ? <Box width={(lanes.tool > 0 ? lanes.tool + 1 : 0) + job.depth * 2 - 0.4} flexShrink={0} justifyContent="flex-end">{icon(kit, 'child', mix(COLORS.rail, colors.quiet, 0.5), 12) as never}</Box> : null}
      {(runs ? dot(kit, ink) : cell(kit, 1.6, icon(kit, job.state === 'running' ? 'done' : job.state, ink, 12))) as never}
      {lanes.tool > 0 && job.depth === 0 ? (cell(kit, lanes.tool, text(kit, job.tool, { color: runs ? toolInk(job.tool) : colors.quiet, size: 'footnote', weight: 'medium', isWhole: true })) as never) : null}
      {grow(kit, named(text(kit, job.name, { color: runs ? colors.text : job.state === 'failed' ? COLORS.bad : colors.label, weight: runs ? 'medium' : 'regular' }))) as never}
      {lanes.lane !== null && hasTime ? (cell(kit, lanes.lane, hasLane(job, lanes.from) ? lane(kit, share(job.startedAt), share(job.endedAt ?? now), laneInk(job)) : text(kit, endedAgo(job, now), { color: colors.quiet, size: 'caption' }), !hasLane(job, lanes.from)) as never) : null}
      <Box flexShrink={0} alignItems="center">
        {cell(kit, lanes.time, ticks ? null : text(kit, time, { color: runs ? colors.text : colors.label, isWhole: true }), true) as never}
        {lanes.tokens > 0 ? (contextOf(kit, job, lanes) as never) : null}
      </Box>
    </Box>
  ))
}

const jobRows = (kit: Kit, jobs: Job[], lanes: Lanes) => {
  const { drawing } = kit
  const table = tableOf(drawing.allJobs, drawing.now, kit.columns)
  return jobs.flatMap(job => [jobRow(kit, job, lanes), ...details(kit, [jobItem(job, table, drawing.now)])])
}

/** The lanes are an axis without numbers, so the first card that has them says how long it is. */
const axis = (kit: Kit, lanes: Lanes): Row[] =>
  lanes.lane === null || lanes.from >= kit.drawing.now ? [] : [[seg(tr().sections.last(spanWord(lanes, kit.drawing.now)), QUIET)]]

const runningNote = (amount: number): Row[] => (amount > 0 ? [[seg(tr().common.running(amount), COLORS.good)]] : [])

/** All work in one card, whosever it is. */
export const agentsCard = (kit: Kit) => {
  const { drawing } = kit
  const loops = drawing.deck.loops.filter(loop => !loop.isDone).length
  const work = drawing.allJobs
  if (work.length === 0 && loops === 0 && drawing.hidden === 0) return null
  const lanes = lanesOf(kit)
  const words = tr().sections
  const notes: Row[] = [
    ...runningNote(work.filter(isRunning).length),
    ...(work.length > 0 ? axis(kit, lanes) : []),
    ...(loops > 0 ? [[seg(words.loops(loops), QUIET)]] : []),
    ...(drawing.hidden > 0 ? [[seg(words.earlier(drawing.hidden), QUIET)]] : []),
  ]
  const title = lanes.tool > 0 ? words.work : kit.columns < NARROW ? words.agents : words.claudeAgents
  return card(kit, 'agents', [heading(kit, title, notes), ...jobRows(kit, work, lanes)])
}

// ---------------------------------------------------------------- Unity and the tests

const testRow = (kit: Kit, item: Faced<TestFace>, columns: { name: number; at: number }) => {
  const { Box } = elementsOf(kit)
  const { face } = item
  const colors = inks()
  const hasFailed = face.failed > 0
  const hasTime = kit.columns >= 60 && face.seconds > 0
  // The counts that matter most come first: the last ones leave where there is no room.
  let room = kit.px - (columns.name + columns.at + 1.6) * 7.5 - 4 * 8 - (hasTime ? 40 : 0)
  const isBare = pxOf(rowText(face.counts[0] ?? []), 'footnote') > room
  const counts = face.counts.slice(0, isBare ? 1 : undefined).filter(count => {
    room -= pxOf(rowText(count), 'footnote') + 8
    return isBare || room >= -8
  })
  return row(kit, item, { label: `${face.name}: ${face.counts.map(rowText).join(', ')}` }, named => (
    <Box gap="md" alignItems="center" flexGrow={1} minWidth={0}>
      {cell(kit, 1.6, icon(kit, hasFailed ? 'failed' : 'done', hasFailed ? COLORS.bad : COLORS.good, 12)) as never}
      {cell(kit, columns.name, named(text(kit, face.name, { color: colors.text }))) as never}
      {grow(
        kit,
        <Box gap="md" alignItems="center">
          {counts.map((count, index) => (
            <Box key={`count-${index}`} flexShrink={0}>
              {segs(kit, isBare ? count.slice(0, 1) : count, { size: 'footnote', isWhole: true }) as never}
            </Box>
          ))}
        </Box>,
      ) as never}
      {hasTime ? (text(kit, took(face.seconds * 1000), { color: colors.quiet, size: 'footnote', isWhole: true }) as never) : null}
      {cell(kit, columns.at, text(kit, when(face.at, kit.drawing.now), { color: colors.quiet, size: 'footnote', isWhole: true }), true) as never}
    </Box>
  ))
}

export const unityCard = (kit: Kit) => {
  const { snap, runs, now } = kit.drawing
  const unity = snap?.unity ?? null
  if (!unity && runs.length === 0) return null
  const words = tr().sections
  const items = faced(runs.map(run => testItem(run, now, kit.columns, runs)), 'test')
  const columns = { name: Math.min(16, cellsFor(items.map(item => item.face.name))), at: cellsFor(items.map(item => when(item.face.at, now)), 'footnote') }
  return card(kit, 'unity', [
    heading(kit, unity ? 'Unity' : words.tests, unity ? unityHead(unity).notes : []),
    ...(items.length === 0 ? [quietLine(kit, `${words.tests}: ${words.noneYet}`)] : items.flatMap(item => [testRow(kit, item, columns), ...details(kit, [item])])),
  ])
}

// ---------------------------------------------------------------- the computer

const CHART_HEIGHT = 28
/** Beside another column the card stands in the shorter one. */
const TALL_CHART_HEIGHT = 76

type ChartItem = { key: string; more: Item['more']; face: ChartFace }

const chart = (kit: Kit, item: ChartItem, width: number, height: number) => {
  const { Box } = elementsOf(kit)
  const { face } = item
  const colors = inks()
  const alt = tr().cards.history(face.name, face.now, face.peak)
  const heat = face.notes[0]
  const peak: Row = [seg(tr().charts.peak(face.peak), colors.quiet)]
  // The heat stands by the name, the peak at the end; where both do not fit, the peak stays.
  const hasHeat = heat !== undefined && pxOf(`${face.name} 100% ${rowText(heat)} ${rowText(peak)}`, 'footnote') + 30 < width
  return row(kit, item, { label: alt, air: 0.8, hasOwnMark: true }, named => (
    <Box flexDirection="column" flexGrow={1} flexShrink={1} width="0%" rowGap="xs">
      <Box gap="sm" alignItems="center">
        {named(text(kit, face.name, { color: colors.label, size: 'footnote', isWhole: true })) as never}
        {text(kit, `${face.now}%`, { color: face.ink === COLORS.computer ? colors.text : face.ink, weight: 'semibold', isWhole: true }) as never}
        {openMark(kit, item) as never}
        <Box flexGrow={1} />
        {hasHeat ? (segs(kit, heat.map(piece => (isLive(piece) || piece.color !== COLORS.text ? piece : { ...piece, color: colors.quiet })), { size: 'caption', isWhole: true }) as never) : null}
        {segs(kit, peak, { size: 'caption' }) as never}
      </Box>
      {area(kit, face.values, COLORS.computer, height, alt) as never}
    </Box>
  ))
}

const disks = (kit: Kit, items: Item[]) =>
  faced(items, 'disks').flatMap(item => [
    row(kit, item, { label: item.face.name }, named => {
      const { Box } = elementsOf(kit)
      const colors = inks()
      return (
        <Box columnGap="lg" flexWrap="wrap" alignItems="center" flexGrow={1} minWidth={0}>
          {named(text(kit, item.face.name, { color: colors.label, size: 'footnote', isWhole: true })) as never}
          {item.face.disks.map(disk => (
            <Box key={`disk-${disk.letter}`} gap="xs" alignItems="center" flexShrink={0}>
              {text(kit, disk.letter, { color: colors.quiet, size: 'footnote', isWhole: true }) as never}
              {text(kit, disk.free, { color: disk.ink, size: 'footnote', weight: 'medium', isWhole: true }) as never}
            </Box>
          ))}
        </Box>
      )
    }),
    ...details(kit, [item]),
  ])

/** Memory in the place and the measure of a load: its bar where they have their history. */
const memoryTile = (kit: Kit, item: Faced<GaugeFace>) => {
  const { Box } = elementsOf(kit)
  const { face } = item
  const colors = inks()
  return row(kit, item, { label: altOf(face), air: 0.8, hasOwnMark: true }, named => (
    <Box flexDirection="column" flexGrow={1} flexShrink={1} width="0%" rowGap="xs">
      <Box gap="sm" alignItems="center">
        {named(text(kit, face.name, { color: colors.label, size: 'footnote', isWhole: true })) as never}
        {text(kit, `${Math.round(face.pct)}%`, { color: face.ink === COLORS.computer ? colors.text : face.ink, weight: 'semibold', isWhole: true }) as never}
        {openMark(kit, item) as never}
        <Box flexGrow={1} />
        {text(kit, rowText(face.detail).trim(), { color: colors.quiet, size: 'caption', isWhole: true }) as never}
      </Box>
      <Box height={1.4} alignItems="center">{meter(kit, shareOf(face), altOf(face)) as never}</Box>
    </Box>
  ))
}

export const computerCard = (kit: Kit, isBeside = false) => {
  const { snap } = kit.drawing
  const words = tr().sections
  const { Box } = elementsOf(kit)
  if (!snap) return card(kit, 'computer', [heading(kit, words.computer), quietLine(kit, words.readingComputer)])
  const charts = chartFaces(snap).map((history): ChartItem => ({ ...history, key: history.face.name }))
  const { left, right } = machineRows(snap, GRID, charts.length > 0)
  const items = [...left, ...right]
  const memory = faced(items, 'gauge')
  const isInLine = hasColumns(kit) && !isBeside && charts.length === 2 && memory.length === 1
  const perRow = kit.columns >= NARROW ? 2 : 1
  const span = charts[0] ? [[seg(words.last(charts[0].face.span), QUIET)]] : []
  if (isInLine) {
    const width = columnWidth(kit) - ROW_PX
    return card(kit, 'computer', [
      heading(kit, words.computer, span),
      beside(kit, [...memory.map(item => memoryTile(kit, item)), ...charts.map(item => chart(kit, item, width, CHART_HEIGHT))]),
      ...details(kit, [...memory, ...charts]),
      ...disks(kit, items),
      ...(snap.error ? [quietLine(kit, `${words.noReading}: ${flat(snap.error)}`)] : []),
    ])
  }
  const failed = snap.error ? `${words.noReading}: ${flat(snap.error)}` : ''
  return card(kit, 'computer', [
    heading(kit, words.computer, span),
    ...inRows(charts, perRow).flatMap(line => [beside(kit, line.map(item => chart(kit, item, (kit.px + ROW_PX) / perRow - ROW_PX, isBeside ? TALL_CHART_HEIGHT : CHART_HEIGHT))), ...details(kit, line)]),
    ...(charts.length > 0 && items.length > 0 ? [<Box key="air" height={0.2} />] : []),
    ...bars(kit, faced(items, 'gauge')),
    ...disks(kit, items),
    ...(failed ? [quietLine(kit, failed)] : []),
  ])
}

// ---------------------------------------------------------------- the log

/** From this many columns the log has room for a longer name beside its text. */
const LONG_NAMES_FROM = 56

const logRoom = (kit: Kit, whoWidth: number) => kit.px - whoWidth * 7.6 - 60

const logRow = (kit: Kit, item: Faced<LogFace>, whoWidth: number, isSameWriter: boolean) => {
  const { Box } = elementsOf(kit)
  const { face } = item
  const colors = inks()
  const isError = face.state === 'error'
  const isLoud = isError || face.state === 'you'
  const room = logRoom(kit, whoWidth) - (face.times > 1 ? 24 : 0)
  return row(kit, item, { label: `${hhmm(face.at)} ${face.who}: ${face.text}`, air: 0.2 }, named => (
    <Box gap="md" alignItems="center" flexGrow={1} minWidth={0}>
      {cell(kit, 5, face.isRepeat ? null : text(kit, hhmm(face.at), { color: colors.quiet, size: 'footnote', isWhole: true })) as never}
      {whoWidth > 0
        ? (cell(kit, whoWidth, isSameWriter ? null : text(kit, face.who, { color: isError ? COLORS.bad : face.whoInk, size: 'footnote', weight: 'medium' })) as never)
        : null}
      {grow(kit, named(text(kit, shortPaths(face.text, room, 'footnote'), { color: isLoud ? colors.text : colors.label, size: 'footnote' }))) as never}
      {face.times > 1 ? (text(kit, `×${face.times}`, { color: colors.quiet, size: 'caption', isWhole: true }) as never) : null}
      {isError ? (icon(kit, 'failed', COLORS.bad, 11) as never) : null}
    </Box>
  ))
}

export const logCard = (kit: Kit, lines: number) => {
  const { drawing } = kit
  const viewed = drawing.render.props.view?.agentId ?? null
  const log = viewed ? drawing.deck.log.filter(entry => entry.agentId === viewed) : drawing.deck.log
  const words = tr().sections
  const widest = kit.columns >= LONG_NAMES_FROM ? 14 : 10
  const isFitting = (text: string) => pxOf(text, 'footnote') <= logRoom(kit, kit.columns < 34 ? 0 : widest)
  const items = faced(lastLogRows(logItems(log, kit.columns - 4, isFitting), lines), 'log')
  const [amount = '', span = ''] = activity(logTrend(drawing.snap?.trend?.log, drawing.deck.log, drawing.now), drawing.now).flatMap(piece => (isLive(piece) ? [] : [piece.text.trim()]))
  const notes: Row[] = viewed ? [[seg(words.thisAgent, QUIET)]] : items.length > 0 ? [[seg(tr().cards.linesIn(amount, span), QUIET)]] : []
  const whoWidth = kit.columns < 34 ? 0 : Math.min(widest, cellsFor(items.map(item => item.face.who), 'footnote'))
  return card(kit, 'log', [
    heading(kit, words.log, notes),
    ...(items.length === 0 ? [quietLine(kit, tr().cards.nothingYet)] : items.flatMap((item, index) => [logRow(kit, item, whoWidth, items[index - 1]?.face.who === item.face.who), ...details(kit, [item])])),
  ])
}
