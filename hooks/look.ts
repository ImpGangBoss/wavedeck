export type Look = { icons: 'plain' | 'nerd'; palette: 'dark' | 'light' }

type Role =
  | 'text'
  | 'label'
  | 'quiet'
  | 'edge'
  | 'track'
  | 'claude'
  | 'codex'
  | 'gemini'
  | 'computer'
  | 'unity'
  | 'good'
  | 'warn'
  | 'bad'
  | 'ink'
  | 'glint'
  | 'card'
  | 'rail'
type Palette = Record<Role, string>

/** The light set keeps the owner's hue and only deepens it to read on white: 4.5:1 for words, 3:1 for lines. Its `warn` is as light
 * as that allows: to an eye that does not tell red from green, only lightness keeps it apart from `bad`. */
export const PALETTES: Record<Look['palette'], Palette> = {
  dark: {
    text: '#f7efe5',
    label: '#bcae9e',
    quiet: '#9a8d80',
    edge: '#6b5e53',
    track: '#7a6d62',
    claude: '#b7a0e8',
    codex: '#63bcc4',
    gemini: '#e5a0c8',
    computer: '#93add6',
    unity: '#d8cfc4',
    good: '#8bc48c',
    warn: '#f0cc5c',
    bad: '#ff7d74',
    ink: '#1c1714',
    glint: '#ffffff',
    card: '#232120',
    rail: '#3b3530',
  },
  light: {
    text: '#1c1714',
    label: '#4f4337',
    quiet: '#675a4f',
    edge: '#857569',
    track: '#958779',
    claude: '#6a45b0',
    codex: '#0b6f78',
    gemini: '#9c3a78',
    computer: '#2f5f9e',
    unity: '#4a4038',
    good: '#2a7a35',
    warn: '#a06000',
    bad: '#b3261e',
    ink: '#ffffff',
    glint: '#1c1714',
    card: '#f7f4f1',
    rail: '#e2dad2',
  },
}

/** The colours in force. `ink` is what is written on a badge, `glint` the brightest point of a light,
 * `card` the ground of a card on the desktop app and `rail` the thin lines on it. */
export const COLORS: Palette = { ...PALETTES.dark }
export let {
  text: TEXT,
  label: LABEL,
  quiet: QUIET,
  edge: EDGE,
  track: TRACK,
  claude: CLAUDE,
  codex: CODEX,
  gemini: GEMINI,
  computer: COMPUTER,
  unity: UNITY,
  good: GOOD,
} = COLORS

const NERD = {
  wavedeck: '\u{F056E}',
  agents: '\u{F06A9}',
  codex: '\u{F018D}',
  gemini: '\u{F0A81}',
  unity: '\u{F06AF}',
  computer: '\u{F0379}',
  log: '\u{F0279}',
  hours: '\u{F051F}',
  days: '\u{F0A33}',
  cost: '\u{F01C1}',
  model: '\u{F0674}',
  project: '\u{F024B}',
  branch: '\u{F062C}',
  git: '\u{F02A2}',
  locked: '\u{F033E}',
  unlocked: '\u{F033F}',
  checks: '\u{F0565}',
  advisor: '\u{F0335}',
  tests: '\u{F0093}',
  ram: '\u{EFC5}',
  commit: '\u{F0328}',
  disk: '\u{F02CA}',
  cpu: '\u{F0EE0}',
  gpu: '\u{F08AE}',
  vram: '\u{F035B}',
  top: '\u{F0128}',
  alert: '\u{F0026}',
  done: '✓',
  failed: '✗',
  you: '\u{F0004}',
  step: '·',
  running: '●',
  idle: '○',
  stopped: '⊠',
  paused: '‖',
  pending: '□',
  skipped: '–',
  child: '└',
  childMid: '├',
  reset: '→',
  push: '↑',
  pull: '↓',
  changed: '~',
  fresh: '+',
  dirty: '*',
  opens: '▸',
  opened: '▾',
  approved: '▪',
  notifyOn: '\u{F009A}',
  notifyOff: '\u{F009B}',
  soundOn: '\u{F057E}',
  soundOff: '\u{F0581}',
}
const PLAIN: typeof NERD = {
  wavedeck: '◆',
  agents: '»',
  codex: '◇',
  gemini: '❖',
  unity: '◈',
  computer: '▣',
  log: '≡',
  hours: '⧖',
  days: '⊞',
  cost: '$',
  model: '◉',
  project: '⌂',
  branch: '↱',
  git: '±',
  locked: '▰',
  unlocked: '▱',
  checks: '⚑',
  advisor: '✦',
  tests: '⊨',
  ram: '▮',
  commit: '▯',
  disk: '◍',
  cpu: '◘',
  gpu: '◨',
  vram: '◧',
  top: '▲',
  alert: '!',
  done: '✓',
  // Not ✗, which the font of Windows Terminal draws slanted, over the cells beside it.
  failed: '×',
  you: '›',
  step: '·',
  running: '●',
  idle: '○',
  stopped: '⊠',
  paused: '‖',
  pending: '□',
  skipped: '–',
  child: '└',
  childMid: '├',
  reset: '→',
  push: '↑',
  pull: '↓',
  changed: '~',
  fresh: '+',
  dirty: '*',
  opens: '▸',
  opened: '▾',
  approved: '•',
  notifyOn: '⊙',
  notifyOff: '⊘',
  soundOn: '♪',
  soundOff: '⊗',
}
export const ICON: typeof NERD = { ...PLAIN }

export const SIGN_SETS = { nerd: NERD, plain: PLAIN }

const nerdSpinner = [1, 2, 3, 4, 5, 6, 7, 8].map(i => String.fromCodePoint(0xf0a9d + i)).join('')
const nerdMoon = Array.from({ length: 15 }, (_, i) => String.fromCodePoint(0xe38d + i))
const plainMoon = Array.from({ length: 15 }, (_, i) => '○◔◑◕●'[Math.round((i / 14) * 4)] ?? '○')

/** A square with a gap on both sides, so that neighbours stay countable: `fa-stop`, and a plain ▪, as ■ fills its cell in some fonts. */
const GLYPHS = {
  nerd: { spinner: nerdSpinner, moon: nerdMoon, square: '\u{F04D}' },
  plain: { spinner: '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏', moon: plainMoon, square: '▪' },
}
export const GLYPH = { ...GLYPHS.plain }

let look: Look = { icons: 'plain', palette: 'dark' }

/** Moving parts run in a realm of their own: they get `lookOf()` in their props and call this first. */
export const setLook = (next: Partial<Look>) => {
  look = { ...look, ...next }
  Object.assign(COLORS, PALETTES[look.palette])
  ;({
    text: TEXT,
    label: LABEL,
    quiet: QUIET,
    edge: EDGE,
    track: TRACK,
    claude: CLAUDE,
    codex: CODEX,
    gemini: GEMINI,
    computer: COMPUTER,
    unity: UNITY,
    good: GOOD,
  } = COLORS)
  Object.assign(ICON, look.icons === 'nerd' ? NERD : PLAIN)
  Object.assign(GLYPH, GLYPHS[look.icons])
}

export const lookOf = (): Look => ({ ...look })

/** Nerd Font icons only on the terminal, whose font the person chooses: the editor, the desktop app and the phones draw in
 * their own face, which has none of them. */
export const iconsFor = (surface: string, wanted: Look['icons'], hasIcons?: boolean | null): Look['icons'] =>
  surface === 'terminal' && hasIcons !== false ? wanted : 'plain'

export const moon = (percent: number) => GLYPH.moon[Math.round((Math.min(100, Math.max(0, percent)) / 100) * 14)] ?? ''
