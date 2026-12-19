import { advisorItem, codexHead, codexRows, jobItem, tableOf, unityHead } from '../agents'
import type { Job } from '../agents'
import { activity, chartFaces, logTrend, spanWord } from '../charts'
import type { ChartFace, ChecksFace, FactFace, GaugeFace, LogFace, TestFace } from '../face'
import { gridOf } from '../grid'
import { lastLogRows, logItems } from '../log'
import { when } from '../limits'
import { COLORS, ICON, QUIET } from '../look'
import { machineRows } from '../machine'
import { checkItem, testItem } from '../results'
import { flat, hhmm, isLive, mix, present, seg, tokens, took } from '../row'
import type { Ink, Item, Row } from '../row'
import { contextItem, limitItems, sessionRows } from '../session'
import { tr } from '../text'
import {
  area, card, cell, cellsFor, clock, clockWidth, details, dot, EDGE, grow, hairline, heading, icon, inks, lane, meter, numberInk, openMark, pxOf,
  quietLine, ring, row, rowText, ROW_PX, segs, shortPaths, strip, text,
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
  const ink = face.ink === COLORS.bad || face.mark === null ? face.ink : face.own
  return { pct: face.pct, mark: face.mark, ink, ...(face.ink === COLORS.bad ? {} : { over: COLORS.warn }) }
}

const altOf = (face: GaugeFace) => {
  const pct = Math.round(face.pct)
  return face.mark === null ? tr().cards.share(face.name, pct) : tr().cards.shareAtTime(face.name, pct, Math.round(face.mark))
}

/** The words under a number from the longest to the shortest: `until Sun 16:40`, `→ Sun 16:40`, `Sun 16:40`; `298k / 400k`, `298k`. */
const formsOf = (face: GaugeFace): [string, string, string] => {
  const whole = rowText(face.detail).trim()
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
        {text(kit, detail, { color: colors.quiet, size: 'caption' }) as never}
      </Box>
    </Box>
  ))
}

type Columns = { name: number; detail: number; words: string[] }

/** The columns of gauges drawn as bars one under the other: each starts and ends where the others do. */
const columnsOf = (faces: GaugeFace[], room: number): Columns => {
  const name = cellsFor(faces.map(face => face.name), 'footnote') + (faces.some(face => [COLORS.bad, COLORS.warn].includes(shareOf(face).ink)) ? 2 : 0)
  const words = detailsOf(faces, room * 0.3)
  return { name, detail: room >= 190 ? cellsFor(words, 'caption') : 0, words }
}

const bar = (kit: Kit, item: Faced<GaugeFace>, columns: Columns, detail: string) => {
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
        ? (cell(kit, columns.detail, text(kit, detail, { color: colors.quiet, size: 'caption', isWhole: true }), true) as never)
        : null}
    </Box>
  ))
}

const bars = (kit: Kit, items: Faced<GaugeFace>[], perRow = 1) => {
  const room = kit.px / perRow
  const columns = columnsOf(items.map(item => item.face), room)
  const drawn = (item: Faced<GaugeFace>) => bar(kit, item, columns, columns.words[items.indexOf(item)] ?? '')
  return inRows(items, perRow).flatMap(line => [...(perRow > 1 ? [beside(kit, line.map(drawn))] : line.map(drawn)), ...details(kit, line)])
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
  return card(
    kit,
    'session',
    [
      ...gauges(kit, gaugeItems(kit)),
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

type Lanes = { from: number; time: number; tokens: number; lane: string | null }

/** The columns both tables of jobs share, and the moment their lanes begin. */
const lanesOf = (kit: Kit): Lanes => {
  const { jobs, codexJobs, now } = kit.drawing
  const all = [...jobs, ...codexJobs]
  const timeOf = (job: Job) => (job.state === 'running' ? clockWidth(job.startedAt, now) : took((job.endedAt ?? now) - job.startedAt).length)
  const longest = Math.max(0, ...all.map(job => (job.contextTokens > 0 ? tokens(job.contextTokens).length : 0)))
  return {
    from: tableOf(all, now, kit.columns).from,
    time: Math.max(5, ...all.filter(job => job.startedAt > 0).map(timeOf)),
    tokens: kit.columns >= NARROW && longest > 0 ? longest + 1.5 : 0,
    lane: kit.columns >= 72 ? '30%' : kit.columns >= 34 ? '20%' : null,
  }
}

const stateInk = (job: Job): Ink =>
  ({ running: COLORS.good, done: inks().quiet, failed: COLORS.bad, stopped: inks().quiet })[job.state]

/** Work that is over steps back behind what runs. */
const laneInk = (job: Job): Ink => (job.state === 'running' || job.state === 'failed' ? stateInk(job) : mix(inks().quiet, COLORS.rail, 0.35))

const jobRow = (kit: Kit, job: Job, lanes: Lanes) => {
  const { Box } = elementsOf(kit)
  const { now } = kit.drawing
  const colors = inks()
  const item = jobItem(job, tableOf([...kit.drawing.jobs, ...kit.drawing.codexJobs], now, kit.columns), now)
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
      {job.depth > 0 ? <Box width={job.depth * 2 - 0.4} flexShrink={0} justifyContent="flex-end">{icon(kit, 'child', mix(COLORS.rail, colors.quiet, 0.5), 12) as never}</Box> : null}
      {(runs ? dot(kit, ink) : cell(kit, 1.6, icon(kit, job.state === 'running' ? 'done' : job.state, ink, 12))) as never}
      {grow(kit, named(text(kit, job.name, { color: runs ? colors.text : colors.label, weight: runs ? 'medium' : 'regular' }))) as never}
      {lanes.lane !== null && hasTime ? (cell(kit, lanes.lane, lane(kit, share(job.startedAt), share(job.endedAt ?? now), laneInk(job))) as never) : null}
      <Box flexShrink={0} alignItems="center">
        {cell(kit, lanes.time, ticks ? null : text(kit, time, { color: runs ? colors.text : colors.label, isWhole: true }), true) as never}
        {lanes.tokens > 0
          ? (cell(kit, lanes.tokens, text(kit, job.contextTokens > 0 ? tokens(job.contextTokens) : '', { color: colors.quiet, size: 'footnote', isWhole: true }), true) as never)
          : null}
      </Box>
    </Box>
  ))
}

const jobRows = (kit: Kit, jobs: Job[], lanes: Lanes) => {
  const { drawing } = kit
  const table = tableOf([...drawing.jobs, ...drawing.codexJobs], drawing.now, kit.columns)
  return jobs.flatMap(job => [jobRow(kit, job, lanes), ...details(kit, [jobItem(job, table, drawing.now)])])
}

/** The lanes are an axis without numbers, so the first card that has them says how long it is. */
const axis = (kit: Kit, lanes: Lanes): Row[] =>
  lanes.lane === null ? [] : [[seg(tr().sections.last(spanWord(lanes, kit.drawing.now)), QUIET)]]

const runningNote = (amount: number): Row[] => (amount > 0 ? [[seg(tr().common.running(amount), COLORS.good)]] : [])

export const agentsCard = (kit: Kit) => {
  const { drawing } = kit
  const loops = drawing.deck.loops.filter(loop => !loop.isDone).length
  if (drawing.jobs.length === 0 && loops === 0 && drawing.hidden === 0) return null
  const lanes = lanesOf(kit)
  const words = tr().sections
  const notes: Row[] = [
    ...runningNote(drawing.jobs.filter(isRunning).length),
    ...(drawing.jobs.length > 0 ? axis(kit, lanes) : []),
    ...(loops > 0 ? [[seg(words.loops(loops), QUIET)]] : []),
    ...(drawing.hidden > 0 ? [[seg(words.earlier(drawing.hidden), QUIET)]] : []),
  ]
  return card(kit, 'agents', [heading(kit, kit.columns < NARROW ? words.agents : words.claudeAgents, notes), ...jobRows(kit, drawing.jobs, lanes)])
}

export const codexCard = (kit: Kit) => {
  const { drawing } = kit
  const codex = drawing.snap?.codex ?? null
  if (!codex) return null
  const lanes = lanesOf(kit)
  const { left, right } = codexRows(codex, drawing.now, GRID)
  const limits = faced([...left, ...right], 'gauge')
  const running = drawing.codexJobs.filter(isRunning).length
  const { notes } = codexHead(codex, running, drawing.now)
  const span = drawing.jobs.length === 0 && drawing.codexJobs.length > 0 ? axis(kit, lanes) : []
  return card(kit, 'codex', [
    heading(kit, 'Codex', [...notes.slice(0, 1), ...span, ...notes.slice(1)]),
    ...bars(kit, limits, kit.columns >= WIDE_CARD ? 2 : 1),
    ...jobRows(kit, drawing.codexJobs, lanes),
  ])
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

const CHART_HEIGHT = 52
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

export const computerCard = (kit: Kit, isBeside = false) => {
  const { snap } = kit.drawing
  const words = tr().sections
  const { Box } = elementsOf(kit)
  if (!snap) return card(kit, 'computer', [heading(kit, words.computer), quietLine(kit, words.readingComputer)])
  const charts = chartFaces(snap).map((history): ChartItem => ({ ...history, key: history.face.name }))
  const { left, right } = machineRows(snap, GRID, charts.length > 0)
  const items = [...left, ...right]
  const perRow = kit.columns >= NARROW ? 2 : 1
  const span = charts[0] ? [[seg(words.last(charts[0].face.span), QUIET)]] : []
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

const logRow = (kit: Kit, item: Faced<LogFace>, whoWidth: number, isSameWriter: boolean) => {
  const { Box } = elementsOf(kit)
  const { face } = item
  const colors = inks()
  const isError = face.state === 'error'
  const isLoud = isError || face.state === 'you'
  const room = kit.px - whoWidth * 7.6 - 60 - (face.times > 1 ? 24 : 0)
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
  const items = faced(lastLogRows(logItems(log, kit.columns - 4), lines), 'log')
  const [amount = '', span = ''] = activity(logTrend(drawing.snap?.trend?.log, drawing.deck.log, drawing.now), drawing.now).flatMap(piece => (isLive(piece) ? [] : [piece.text.trim()]))
  const notes: Row[] = viewed ? [[seg(words.thisAgent, QUIET)]] : items.length > 0 ? [[seg(tr().cards.linesIn(amount, span), QUIET)]] : []
  const widest = kit.columns >= WIDE_CARD ? 14 : 10
  const whoWidth = kit.columns < 34 ? 0 : Math.min(widest, cellsFor(items.map(item => item.face.who), 'footnote'))
  return card(kit, 'log', [
    heading(kit, words.log, notes),
    ...(items.length === 0 ? [quietLine(kit, tr().cards.nothingYet)] : items.flatMap((item, index) => [logRow(kit, item, whoWidth, items[index - 1]?.face.who === item.face.who), ...details(kit, [item])])),
  ])
}
