import type { AgentCard, Architect, Gate, Main, Usage } from '../types'
import { contextFill, gateSummary, isAdvising, waitWords } from './core'
import { dayTime, limitName, limitNow, SPEND } from './limits'
import { tr } from './text'

/** From here a limit says when it starts anew: below, the time is no decision. */
const RESET_FROM = 50
/** The week is named only once it is a concern. */
const WEEK_FROM = 50

export type StatusInput = {
  main: Pick<Main, 'waiting'>
  usage: Pick<Usage, 'tokens' | 'window' | 'compactWindow' | 'limits'>
  cards: Pick<AgentCard, 'status'>[]
  architect: Architect
  gate: Gate
  advisor: string
}

const limitPart = (limit: Usage['limits'][number], now: number) => {
  const name = limitName(limit.kind)
  if (!name) return null
  const { pct, resetsAt } = limitNow(limit, now)
  const percent = Math.round(pct)
  const words = tr().status
  if (name === SPEND) return words.spend(percent)
  const isWeek = name !== '5 hours'
  if (isWeek && percent < WEEK_FROM) return null
  const reset = resetsAt && percent >= RESET_FROM ? ` ${words.till(dayTime(resetsAt, now))}` : ''
  return `${isWeek ? words.sevenDays : words.fiveHours} ${percent}%${reset}`
}

/**
 * The status line under the prompt, most urgent first: a wait on the person, the context,
 * the limits that matter now, the agents at work, the advisor, denied calls. Nothing at rest is said.
 */
export function statusText({ main, usage, cards, architect, gate, advisor }: StatusInput, now: number): string | undefined {
  const fill = contextFill(usage)
  const running = cards.filter(card => card.status === 'running').length
  const hasAdvisor = architect.consults.length > 0 || architect.ids.length > 0
  const denied = gateSummary(gate).deny
  const words = tr().status
  const parts = [
    main.waiting ? words.waitsFor(waitWords(main.waiting.on).short) : null,
    fill.pct !== null ? words.context(Math.round(fill.pct)) : null,
    ...usage.limits.map(limit => limitPart(limit, now)),
    running > 0 ? words.agentsRunning(running) : null,
    hasAdvisor ? `${advisor} ${isAdvising(architect) ? words.advising : architect.consults.length}` : null,
    denied > 0 ? words.denied(denied) : null,
  ].filter(part => part !== null)
  return parts.length > 0 ? parts.join(' · ') : undefined
}
