import { pluralFor } from '../plural'

const plural = pluralFor('en')

/** The rows of the agents, of Codex and of Unity, and what they unfold. */
export const agents = {
  agent: 'agent',
  starting: 'starting…',
  share: 'Share',
  shareOf: (percent: number) => `${percent}% of the session's input tokens`,
  kind: 'Kind',
  started: 'Started',
  /** `wrote` is the tokens the agent wrote, or '' before it wrote any. */
  startedWith: (time: string, steps: number, wrote: string) =>
    `${time}, ${steps} ${plural(steps, { one: 'step', other: 'steps' })}${wrote ? `, wrote ${wrote} tokens` : ''}`,
  model: 'Model',
  folder: 'Folder',
  context: 'Context',
  contextOf: (used: string, window: string, percent: number) => `${used} of ${window}, ${percent}%`,
  tokens: 'Tokens',
  tokensOf: (sent: string, wrote: string) => `${sent} in, ${wrote} out`,
  plan: 'Plan',
  reported: 'Reported',
  ago: (span: string) => `${span} ago`,
  window: 'Window',
  reset: 'reset',
  idle: 'idle',
  waitsForAnswer: 'waits for an answer',
  closed: 'closed',
  noErrors: 'no errors',
  /** What the Unity editor is doing, by the state its reader reports; a state not named here is shown as it came. */
  unityStates: {
    ready: 'ready',
    playing: 'playing',
    paused: 'paused',
    testing: 'testing',
    compiling: 'compiling',
    reloading: 'reloading',
    importing: 'importing',
    busy: 'busy',
    dialog: 'dialog',
    'not responding': 'not responding',
  },
}
