import { pluralFor } from '../plural'

const plural = pluralFor('en')

/** The headings of the panels and the lines they draw themselves. */
export const sections = {
  taller: '… make the window taller for the rest',
  /** How long the lanes of the agents reach back. */
  last: (span: string) => `last ${span}`,
  advisor: 'Advisor',
  thinking: 'thinking',
  onCall: 'on call',
  loops: (amount: number) => `${amount} ${plural(amount, { one: 'background loop', other: 'background loops' })}`,
  earlier: (amount: number) => `${amount} earlier`,
  idleTools: (_amount: number): string => 'Idle',
  noLimitsYet: 'No limits known yet',
  askForLimits: '/wavedeck limits asks for them',
  work: 'Work',
  claudeAgents: 'Claude agents',
  agents: 'Agents',
  tests: 'Tests',
  noneYet: 'none yet',
  noReading: 'No reading',
  computer: 'Computer',
  readingComputer: 'Reading the computer…',
  thisAgent: 'this agent',
  log: 'Log',
}
