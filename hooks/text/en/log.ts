/** The lines of the log: what the session, its agents and the advisor did. */
export const log = {
  /** An advisor consulted at a moment of the turn (`before a plan`, `error repeats`, `before done`), through `via`. */
  consultAt: (moment: string, via: string) => `${moment} · ${via}`,
  consulted: (via: string) => `consulted · ${via}`,
  /** A consult opened as a server-side tool. */
  viaTool: (name: string) => `${name} tool`,
  advice: (text: string) => `advice: ${text}`,
  adviceReturned: 'advice returned',
  /** How it was set off: `manual`, `auto` or `plugin`. */
  compacted: (trigger: string) => `context compacted (${trigger})`,
  compactedEstimated: 'context compacted (estimated)',
  resumed: 'resumed',
  hitMaxTokens: 'hit max_tokens',
  done: (took: string) => `done · ${took}`,
  stopped: 'stopped',
  failed: 'failed',
  /** A call the person or a rule refused, after what it was. */
  callDenied: (call: string) => `${call}  denied`,
  deniedByRule: (detail: string) => `denied by rule · ${detail}`,
  /** The detail of a log row that names who wrote it. */
  from: 'From',
  /** Who wrote a line, by its id: you, the main session, the permission gate and the engine. An agent goes by its own name. */
  who: { you: 'you', main: 'main', gate: 'gate', engine: 'engine', agent: 'agent' } as Record<string, string>,
}
