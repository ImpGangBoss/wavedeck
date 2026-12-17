import { TEXT, LABEL, QUIET, COLORS } from './look'

export type Ink = string

export type Seg = { text: string; color: Ink; bold?: boolean; back?: Ink }

/** A part that moves by itself on the terminal's clock; `still` is the same part where nothing may move. */
export type Live = {
  live: 'gauge' | 'lane' | 'clock' | 'sign' | 'surge' | 'wave' | 'bars'
  key: string
  width: number
  props: Record<string, unknown>
  still: Seg[]
}

export type Row = (Seg | Live)[]

/** A row and what a press unfolds under it. `more` is null where the row already says everything; then it is no button. */
export type Item = { key: string; row: Row; more: (() => (Row | string)[]) | null; block?: Block }

type Block = { id: string; isFirst: boolean; isLast: boolean }

export type Columns = { left: Item[]; right: Item[] }

export const NAME_WIDTH = 9

export const LEAD_WIDTH = 2 + NAME_WIDTH

export const DETAILS_WIDTH = 11

const FACT_NAME_WIDTH = 14

const MAX_WRAP_LINES = 8

export const RED_FROM = 90

const BYTES_PER_GB = 1024 ** 3

/** Control bytes of text that came from tools and agents would move the cursor or restyle the pane. */
const clean = (text: string) => text.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, ' ')

export const seg = (text: string, color: Ink = TEXT, bold = false): Seg =>
  bold ? { text: clean(text), color, bold } : { text: clean(text), color }

export const isLive = (piece: Seg | Live): piece is Live => 'live' in piece

export const lengthOf = (row: Row) => row.reduce((total, piece) => total + (isLive(piece) ? piece.width : [...piece.text].length), 0)

export const cut = (text: string, width: number) =>
  [...text].length <= width ? text : `${[...text].slice(0, Math.max(0, width - 1)).join('')}…`

export const flat = (text: string) => clean(text).replace(/\s+/g, ' ').trim()

const channelsOf = (hex: string) => [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16))

export const mix = (from: Ink, to: Ink, amount: number) => {
  const target = channelsOf(to)
  const channels = channelsOf(from).map((value, i) => Math.round(value + ((target[i] ?? value) - value) * amount))
  return `#${channels.map(channel => channel.toString(16).padStart(2, '0')).join('')}`
}

/** One rule for bars, badges and disks: red from `bad` percent used, yellow from `warn`, else the owner's colour. */
export const shade = (percent: number, own: Ink, warn = 75, bad = RED_FROM): Ink =>
  percent >= bad ? COLORS.bad : percent >= warn ? COLORS.warn : own

export const merged = (cells: Seg[]): Seg[] =>
  cells.reduce<Seg[]>((out, cell) => {
    const last = out[out.length - 1]
    if (last && last.color === cell.color) last.text += cell.text
    else out.push({ ...cell })
    return out
  }, [])

const gigabytes = (value: number) => (value < 9.95 ? value.toFixed(1) : value.toFixed(0))

/** A whole number of GB is written without its zero: 8, not 8.0. */
export const size = (bytes: number) => gigabytes(bytes / BYTES_PER_GB).replace(/\.0$/, '')

export const tokens = (amount: number) =>
  amount >= 1e6 ? `${(amount / 1e6).toFixed(1).replace('.0', '')}M` : `${Math.round(amount / 1000)}k`

export const usd = (amount: number) => `$${amount.toFixed(2)}`

const two = (value: number) => String(value).padStart(2, '0')

export const took = (ms: number) => {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  if (seconds < 3600) return `${Math.floor(seconds / 60)}:${two(seconds % 60)}`
  return `${Math.floor(seconds / 3600)}:${two(Math.floor((seconds % 3600) / 60))}:${two(seconds % 60)}`
}

export const hhmm = (at: number) => `${two(new Date(at).getHours())}:${two(new Date(at).getMinutes())}`

export const isSameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString()

export const count = (amount: number, noun: string) => `${amount} ${noun}${amount === 1 ? '' : 's'}`

export const lead = (icon: string, name: string, color: Ink = QUIET): Seg[] => [seg(`${icon} `, color), seg(name.padEnd(NAME_WIDTH), LABEL)]

export const fact = (name: string, value: string, color: Ink = TEXT): Row => [seg(name.padEnd(FACT_NAME_WIDTH), QUIET), seg(value, color)]

/** The row `cells` shorter where its name (the piece at `name`) becomes a button with chrome: first the spaces after the
 * name, then the spaces at the row's end, then its end is cut; only where it ends in a moving part, which keeps its width
 * (an agent's clock), the name itself is cut, never to nothing. */
export const shortenRow = (row: Row, cells: number, name: number, isNameKept = false): Row => {
  let left = cells
  const out = [...row]
  const trim = (index: number) => {
    const piece = out[index]
    if (!piece || isLive(piece) || left <= 0) return false
    const kept = piece.text.replace(/ +$/, match => match.slice(Math.min(left, match.length)))
    left -= [...piece.text].length - [...kept].length
    out[index] = { ...piece, text: kept }
    return kept.length === 0
  }
  if (!isNameKept) trim(name)
  for (let index = out.length - 1; index > name && trim(index); index -= 1);
  const last = out[out.length - 1]
  if (left > 0 && last && !isLive(last) && out.length - 1 > name) return fitRow(out, Math.max(0, lengthOf(out) - left))
  const named = out[name]
  if (left > 0 && named && !isLive(named)) out[name] = { ...named, text: cut(named.text, Math.max(1, [...named.text].length - left)) }
  return out
}

/** Cut where the row passes `width`: the piece that crosses it ends in `…` and what follows is left out, so a row is never
 * wider than its place, also where no moving part clips it (VS Code). A live last piece draws at its own width and is kept. */
export const fitRow = (row: Row, width: number): Row => {
  const last = row[row.length - 1]
  if (!last || isLive(last) || lengthOf(row) <= width) return row
  const out: Row = []
  let used = 0
  for (const piece of row) {
    const size = lengthOf([piece])
    if (used + size <= width) {
      out.push(piece)
      used += size
      continue
    }
    if (!isLive(piece) && width - used > 0) out.push({ ...piece, text: cut(piece.text, width - used) })
    break
  }
  return out
}

const plainOf = (row: Row) => row.map(piece => (isLive(piece) ? piece.still.map(cell => cell.text).join('') : piece.text)).join('')

const wordsOf = (text: string) =>
  flat(text)
    .toLowerCase()
    .match(/[\p{L}\p{N}]+/gu) ?? []

/** What a line says; the name of a fact (a quiet cell of 14) is no news. */
const sayingOf = (line: Row | string) => {
  if (typeof line === 'string') return line
  const [first] = line
  const isFactName = first && !isLive(first) && first.color === QUIET && [...first.text].length === FACT_NAME_WIDTH
  return plainOf(isFactName ? line.slice(1) : line)
}

export const adds = (row: Row, width: number, lines: (Row | string)[]): boolean => {
  const seen = new Set(wordsOf(plainOf(fitRow(row, width))))
  return lines.some(line => wordsOf(sayingOf(line)).some(word => !seen.has(word)))
}

export const moreOf = (row: Row, width: number, lines: (Row | string)[]): Item['more'] =>
  adds(row, width, lines) ? () => tidy(lines) : null

export const wrap = (text: string, width: number): string[] => {
  const lines: string[] = []
  for (const word of flat(text).split(' ')) {
    const last = lines[lines.length - 1]
    if (last !== undefined && last.length + 1 + word.length <= width) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(cut(word, width))
  }
  if (lines.length <= MAX_WRAP_LINES) return lines
  return [...lines.slice(0, MAX_WRAP_LINES - 1), cut(`${lines[MAX_WRAP_LINES - 1]} …`, width)]
}

export const dotted = (parts: Row[], room: number): Row => {
  let joined: Row = []
  for (const part of parts) {
    const longer = joined.length > 0 ? [...joined, seg(' · ', QUIET), ...part] : part
    if (lengthOf(longer) > room) break
    joined = longer
  }
  return joined
}

export const flow = (parts: Row[], room: number): Row[] => {
  const rows: Row[] = []
  for (const part of parts) {
    const last = rows[rows.length - 1]
    if (last && lengthOf(last) + 3 + lengthOf(part) <= room) last.push(seg('   '), ...part)
    else rows.push([...part])
  }
  return rows
}

export const present = (items: (Item | null)[]) => items.filter((item): item is Item => item !== null)

const tidy = <T extends Row | string>(lines: T[]): T[] => lines.map(line => (typeof line === 'string' ? (clean(line) as T) : line))

export const rowsOrNull = <T extends Row | string>(lines: T[]): (() => T[]) | null => (lines.length > 0 ? () => tidy(lines) : null)
