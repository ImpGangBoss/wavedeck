import type { Snap } from '../types'
import { TEXT, LABEL, QUIET, COMPUTER, ICON, COLORS } from './look'
import { barOf, load, pairOf } from './bars'
import { chart, cpuMore, gpuMore, heatOf } from './charts'
import type { Grid } from './grid'
import {
  cut,
  DETAILS_WIDTH,
  dotted,
  isLive,
  moreOf,
  fact,
  lead,
  LEAD_WIDTH,
  lengthOf,
  padLeft,
  padTo,
  present,
  RED_FROM,
  rowsOrNull,
  seg,
  shade,
  size,
} from './row'
import type { Columns, Item, Row } from './row'
import { tr } from './text'

type Pair = [number, number]
type Disk = Snap['disks'][number]

const GPU_TEMP_WIDTH = 4
const APPS_SHOWN = 6

export const isTight = (snap: Snap) => snap.commit !== null && snap.commit[0] / snap.commit[1] >= RED_FROM / 100

export const programs = (snap: Snap): Row[] => {
  const all = snap.commit?.[0] ?? 0
  const words = tr().machine
  return snap.top.map(program => [
    seg(padTo(cut(program.name, 13), 14), LABEL),
    ...(all > 0 ? [barOf(`top-${program.name}`, '━', (program.bytes / all) * 100, 8, COMPUTER), seg(' ')] : []),
    seg(padLeft(words.gigabytes(size(program.bytes)), 7)),
    ...(program.count > 1 ? [seg(`  ${words.processes(program.count)}`, QUIET)] : []),
  ])
}

const usedPercent = (disk: Disk) => 100 - (100 * disk.free) / disk.total

const freeFact = (pair: Pair | null | undefined) => fact(tr().machine.free, tr().machine.gigabytes(pair ? size(pair[1] - pair[0]) : '0'))

/** `key` names the row the same in every language. */
const pairItem = (key: string, name: string, icon: string, pair: Pair | null | undefined, more: (Row | string)[], grid: Grid): Item | null => {
  if (!pair) return null
  const row = load(name, icon, (pair[0] / pair[1]) * 100, pairOf(size(pair[0]), tr().machine.gigabytes(size(pair[1]))), grid, key)
  return { key, row, more: moreOf(row, grid.half, more) }
}

const disksItem = (disks: Disk[], width: number): Item | null => {
  if (disks.length === 0) return null
  const isLow = disks.some(disk => usedPercent(disk) >= RED_FROM)
  const words = tr().machine
  const rowOf = (isLong: boolean): Row => {
    const gap = isLong ? '  ' : ' '
    return [
      ...lead(ICON.disk, words.free, isLow ? COLORS.bad : COMPUTER),
      ...disks.flatMap((disk, index) => [
        seg(`${index ? gap : ''}${disk.letter} `, QUIET),
        seg(size(disk.free), shade(usedPercent(disk), TEXT, RED_FROM)),
        ...(isLong ? [seg(` ${words.gb}`, QUIET)] : []),
      ]),
      ...(isLong ? [] : [seg(` ${words.gb}`, QUIET)]),
    ]
  }
  return {
    key: 'disks',
    row: lengthOf(rowOf(true)) <= width ? rowOf(true) : rowOf(false),
    more: () =>
      disks.map((disk): Row => [
        seg(`${words.disk(disk.letter)}  `, LABEL),
        barOf(`disk-${disk.letter}`, '━', usedPercent(disk), 8, COMPUTER),
        seg(`  ${words.diskFree(size(disk.free), size(disk.total))}`, shade(usedPercent(disk), TEXT, RED_FROM)),
      ]),
  }
}

const processorItems = (snap: Snap, grid: Grid): (Item | null)[] => {
  const { trend, gpu } = snap
  const cpu: Item | null =
    snap.cpu === null
      ? null
      : {
          key: 'CPU',
          row: load('CPU', ICON.cpu, snap.cpu, trend ? chart(trend.cpu, trend.n, DETAILS_WIDTH) : [], grid),
          more: rowsOrNull(cpuMore(snap)),
        }
  if (!gpu) return [cpu, null]
  const temperature = seg(`${gpu.temp}°`.padEnd(GPU_TEMP_WIDTH), heatOf(gpu.temp))
  const gpuChart = trend ? chart(trend.gpu, trend.n, DETAILS_WIDTH - GPU_TEMP_WIDTH) : []
  return [
    cpu,
    {
      key: 'GPU',
      row: load('GPU', ICON.gpu, gpu.pct, [temperature, ...gpuChart], grid),
      more: rowsOrNull(gpuMore(snap, { temp: grid.hasDetails, power: false })),
    },
  ]
}

/** `hasCharts`: the loads have charts below that say all their rows would. */
export const machineRows = (snap: Snap, grid: Grid, hasCharts = false): Columns => {
  const ram = pairItem('RAM', 'RAM', ICON.ram, snap.ram, [freeFact(snap.ram)], grid)
  const commit = pairItem('Commit', tr().machine.commit, ICON.commit, snap.commit, [freeFact(snap.commit), ...programs(snap)], grid)
  const vram = pairItem('VRAM', 'VRAM', ICON.vram, snap.gpu?.vram, [freeFact(snap.gpu?.vram)], grid)
  const disks = disksItem(snap.disks, grid.half)
  if (hasCharts) return { left: present([ram, commit]), right: present([vram, disks]) }
  return { left: present([ram, commit, disks]), right: present([...processorItems(snap, grid), vram]) }
}

/** `key` names the reading the same in every language. */
type Reading = { key: string; name: string; icon: string; pct: number }

const readingsOf = (snap: Snap): Reading[] => {
  const all: [string, string, string, number | null][] = [
    ['Commit', tr().machine.commit, ICON.commit, snap.commit && (snap.commit[0] / snap.commit[1]) * 100],
    ['RAM', 'RAM', ICON.ram, snap.ram && (snap.ram[0] / snap.ram[1]) * 100],
    ['CPU', 'CPU', ICON.cpu, snap.cpu],
    ['GPU', 'GPU', ICON.gpu, snap.gpu?.pct ?? null],
  ]
  return all.flatMap(([key, name, icon, pct]) => (pct === null ? [] : [{ key, name, icon, pct }]))
}

const LONGEST_LEAN_BAR = 10
const LEAST_LEAN_BAR = 3

export const machineItem = (snap: Snap, room: number): Item => {
  const readings = readingsOf(snap)
  const partsOf = (barWidth: number, hasNames: boolean): Row[] =>
    readings.map(({ key, name, icon, pct }) => [
      seg(`${icon} `, shade(pct, COMPUTER)),
      ...(hasNames ? [seg(`${name} `, LABEL)] : []),
      ...(barWidth > 0 ? [barOf(`lean-${key}`, '━', pct, barWidth, COMPUTER), seg(' ')] : []),
      seg(`${Math.round(pct)}%`, shade(pct, TEXT), true),
    ])
  const joined = (parts: Row[], gap: number): Row => parts.flatMap((part, index) => (index > 0 ? [seg(' '.repeat(gap)), ...part] : part))
  const options = [true, false].flatMap(hasNames =>
    [3, 2, 1].map(gap => {
      const withoutBars = lengthOf(joined(partsOf(0, hasNames), gap))
      const barWidth = Math.min(LONGEST_LEAN_BAR, Math.floor((room - withoutBars) / Math.max(1, readings.length)) - 1)
      return joined(partsOf(barWidth >= LEAST_LEAN_BAR ? barWidth : 0, hasNames), gap)
    }),
  )
  const row = options.find(option => lengthOf(option) <= room) ?? joined(partsOf(0, false), 1)
  return { key: 'computer', row, more: rowsOrNull(programs(snap)) }
}

export const appsItem = (snap: Snap, room: number): Item | null => {
  if (snap.top.length === 0) return null
  const shown = dotted(
    snap.top.slice(0, APPS_SHOWN).map(program => [seg(`${program.name} `, LABEL), seg(size(program.bytes), LABEL), seg(` ${tr().machine.gb}`, QUIET)]),
    room - LEAD_WIDTH,
  )
  const shownCount = shown.filter(piece => !isLive(piece) && piece.text === ' · ').length + 1
  // The list adds the number of processes behind a name and the programs that did not fit.
  const isMore = snap.top.length > shownCount || snap.top.some(program => program.count > 1)
  return { key: 'top', row: [...lead(ICON.top, tr().machine.top, COMPUTER), ...shown], more: isMore ? () => programs(snap) : null }
}

export const parseSnap = (text: string): Snap | null => {
  try {
    const snap = JSON.parse(text) as Snap
    return Array.isArray(snap.disks) && Array.isArray(snap.top) ? snap : null
  } catch {
    return null
  }
}
