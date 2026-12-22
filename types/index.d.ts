export type Moment = 'before a plan' | 'error repeats' | 'before done'

export type Bucket = 'file' | 'shell' | 'other'

/** rule: settings allowed it. ask: put to the decider, outcome pending. cleared: asked, then ran. deny: refused. */
export type Verdict = 'rule' | 'ask' | 'cleared' | 'deny'

export type Main = {
  model: string
  effort: string
  steps: number
  isRunning: boolean
  /** The main loop's last answered request: time to its first piece of response; null until one is measured. */
  speed?: { ttftMs: number } | null
  /** What the session waits on the person for (`session.state`'s `waitingFor`), and since when; null while it works or rests. */
  waiting: { on: string; since: number } | null
  /** The input tokens of every request of this session, main loop and agents, by how the prompt cache served them. */
  input: Input
  /** The tokens of the same requests by the model that answered, and when the first of them was asked; null before it. */
  spent: Spent[]
  since: number | null
}

/** Tokens of one model: all its input, the part of it the cache served, and what it wrote. */
export type Spent = { model: string; sent: number; cached: number; out: number }

/** The person's switches on the pane's frame: whether the waits are told by a notification and by a chime. Kept across sessions. */
export type Switches = { notifications: boolean; sound: boolean }

/** Input tokens by how the prompt cache served them: read from it, written to it, or neither. */
export type Input = { read: number; written: number; fresh: number }

/** A limit's reading at a moment: the trail its recent pace is measured on. */
export type LimitPoint = { at: number; pct: number }

/** One category of the context as /context lists it (`System tools`, `Messages`), estimated. */
export type ContextPart = { id: string; name: string; tokens: number }

export type Usage = {
  pct: number | null
  tokens: number | null
  window: number
  /** The window the host measures context against when auto-compaction is on and it is smaller than the model's; else null. */
  compactWindow: number | null
  /** The fill at which Claude Code compacts by itself; null with auto-compaction off or before a reading. */
  compactAt: number | null
  /** The model window `compactWindow` was read for, so a model switch reads it again; 0 = to be read. */
  compactFor: number
  /** Reads for this model window that came back with no breakdown or failed; it stops asking at 3. */
  compactMisses: number
  costUsd: number | null
  /** `resetsAt`: when the window resets, in ms since the epoch; null when the API gave no time. */
  limits: { kind: string; pct: number; resetsAt?: number | null }[]
  compactions: number
  lastCompactAt: number | null
  /** `compactions` counts main-loop requests that found the context emptied (afterFillRead), not session.compact calls. */
  isCompactEstimate: boolean
  /** session.compact has reached this mod: from then on the count is that hook's alone. */
  isCompactHooked: boolean
  /** A main-loop response has come back since the context last started over, so `$.session.usage()` reports a fill. */
  hasFill: boolean
  /** When a response last came back: the limits are as of then, and another session may have used them since. */
  limitsAt: number | null
  /** Each window's readings of about the last hour, by `kind`, one point per change. */
  limitTrail: Record<string, LimitPoint[]>
  /** What fills the context, from the last breakdown; empty before one. */
  parts: ContextPart[]
  /** The prompt cache: until when it is warm (null when cold or unknown), its lifetime, and why it last missed. */
  cache: { warmUntil: number | null; ttl: string; missedFor: string[] }
}

export type Consult = { id: string; at: number; endAt: number | null; moment: Moment; via: string }

export type Architect = { consults: Consult[]; ids: string[]; seen: string[]; lastAdvice: string }

export type Check = {
  id: string
  tool: string
  bucket: Bucket
  verdict: Verdict
  inSubagent: boolean
  detail: string
  at: number
}

export type Tally = { rule: number; ask: number; cleared: number; deny: number }

export type Gate = { recent: Check[]; totals: Record<Bucket, Tally> }

export type ToolNote = { tool: string; text: string; isError: boolean }

export type AgentCard = {
  id: string
  type: string
  model: string
  description: string
  status: string
  spawnedAt: number
  endedAt: number | null
  /** The agent's context now: input + cache read + cache write of its latest step. */
  ctx: number
  /** Output tokens summed over its steps. */
  out: number
  /** Input tokens summed over its steps, cached or not: its share of the session's. */
  sent: number
  steps: number
  lastStop: string | null
  tools: ToolNote[]
  answer: string
}

/** A model loop whose id matches no card: a workflow agent, a compaction or a memory fork. */
export type Loop = { id: string; steps: number; firstAt: number; lastAt: number; isDone: boolean }

export type LogLine = {
  at: number
  who: string
  text: string
  agentId: string | null
  kind: 'info' | 'error' | 'consult' | 'done'
}

export type Turn = {
  edits: number
  errorStreak: number
  errors: number
  isReviewing: boolean
  startedAt: number
  costAtStart: number | null
  input: Input
}

export type Receipt = {
  durationMs: number
  agents: number
  edits: number
  errors: number
  costDelta: number | null
  reason: string
  input: Input
}

/** A main turn that has ended, as the history of turns keeps it: the newest last. */
export type PastTurn = { endedAt: number; durationMs: number; edits: number; errors: number; costDelta: number | null; reason: string }

export type UnityState =
  | 'ready' | 'playing' | 'paused' | 'compiling' | 'importing' | 'testing' | 'reloading' | 'busy' | 'dialog' | 'not responding' | 'closed'

/** One run of tests. `at` is when it ended, in ms since the epoch; `names` are the first that failed. */
export type TestRun = { name: string; passed: number; failed: number; skipped: number; seconds: number; at: number; names: string[] }

export type Unity = {
  state: UnityState
  /** A dialog's title, or how long a busy editor has not answered. */
  detail: string
  scene: string
  isDirty: boolean
  version: string
  errors: number
  firstError: string
  test: TestRun | null
}

/** A run of another coding agent, Codex or Gemini. */
export type OutsideRun = {
  id: string
  /** The run whose agent this is; null for a run started by hand or by a program. */
  parent: string | null
  /** What it was asked; empty until the tool has written that down. */
  title: string
  status: 'running' | 'done' | 'failed' | 'stopped'
  startedAt: number
  endedAt: number | null
  ctx: number
  /** The model's context window; 0 where the tool does not say it. */
  window: number
  /** The tokens of the whole run: all its input, the part of it the cache served, and what it wrote; 0 where not known. */
  sent: number
  cached: number
  out: number
  model: string
  effort: string
  cwd: string
  /** The last things it did. */
  tools: ToolNote[]
  /** The start of its last message, or why it failed; empty while it has neither. */
  answer: string
}
/** A window of another tool's limits. `at` is when the tool reported it; it does so only while it works. */
export type OutsideLimit = {
  pct: number
  resetsAt: number | null
  minutes: number
  at?: number
  /** Of the models agy offers beside Gemini, Claude and GPT, which have limits of their own. */
  isOther?: true
}
export type Codex = {
  model: string
  effort: string
  /** The person's plan, as the tool names it; empty where it has not said. */
  plan: string
  limits: OutsideLimit[]
  runs: OutsideRun[]
}
/** `limits` is empty until `/wavedeck gemini` or `/wavedeck limits` has asked Antigravity CLI for them. */
export type Gemini = { plan: string; limits: OutsideLimit[]; runs: OutsideRun[] }

/** The last readings, the newest last; `n` counts all of them, so that the cells of a chart keep their bounds. */
export type Trend = { n: number; cpu: number[]; gpu: number[]; context: { at: number; tokens: number }[]; log?: LogTrend }
/** How much was logged in every 20 seconds; `i` is the time divided by them. */
export type LogTrend = { since: number; last: number; ticks: { i: number; n: number; bad: number }[] }
/** One reading of machine.py. Sizes are bytes as [used, total]; a source that failed is null. */
export type Snap = {
  trend?: Trend
  ram: [number, number] | null
  commit: [number, number] | null
  cpu: number | null
  threads: number
  gpu: { pct: number; temp: number; watts: number; vram: [number, number] } | null
  disks: { letter: string; free: number; total: number }[]
  top: { name: string; count: number; bytes: number }[]
  /** `branch` is empty outside git. `changed` is null where git did not answer, `ahead` where there is nowhere to push;
   *  `files` and `toPush` hold the first few. */
  place: {
    root: string
    folder: string
    branch: string
    lastCommit: string
    changed: number | null
    new: number
    files: string[]
    ahead: number | null
    behind: number
    upstream: string
    toPush: string[]
  } | null
  /** Null where the folder is no Unity project. */
  unity: Unity | null
  /** Null where Codex is not installed and has told nothing in the last days. */
  codex: Codex | null
  /** Null where Antigravity CLI is not installed, has not run in this project in the last hour and its limits are not known. */
  gemini: Gemini | null
  /** What the other tools spent in this project since `Main.since`, by model; null or absent before that. */
  spent?: { codex: Spent[]; gemini: Spent[] } | null
  /** False where the terminal's font is known to have no Nerd Font icons; else null. */
  hasIcons?: boolean | null
  error: string | null
}

/** The key of the row whose details are unfolded. */
export type Open = { row: string | null }

declare module 'claude-code' {
  interface PluginState {
    'wavedeck': {
      main: Main
      usage: Usage
      architect: Architect
      gate: Gate
      agents: AgentCard[]
      loops: Loop[]
      log: LogLine[]
      turn: Turn
      receipt: Receipt | null
      turns: PastTurn[]
      snap: Shaped<Snap | null>
      open: Shaped<Open>
      dotnet: Shaped<TestRun | null>
      switches: Shaped<Switches>
    }
  }
}
