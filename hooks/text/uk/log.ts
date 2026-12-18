import type { Catalogue } from '..'

const MOMENTS: Record<string, string> = {
  'before a plan': 'перед планом',
  'error repeats': 'повтор помилки',
  'before done': 'перед завершенням',
}

const TRIGGERS: Record<string, string> = { manual: 'вручну', auto: 'авто', plugin: 'плагін' }

/** Рядки журналу. */
export const log: Catalogue['log'] = {
  consultAt: (moment, via) => `${MOMENTS[moment] ?? moment} · ${via}`,
  consulted: via => `консультація · ${via}`,
  viaTool: name => `інструмент ${name}`,
  advice: text => `порада: ${text}`,
  adviceReturned: 'пораду отримано',
  compacted: trigger => `контекст стиснуто (${TRIGGERS[trigger] ?? trigger})`,
  compactedEstimated: 'контекст стиснуто (оцінка)',
  resumed: 'відновлено',
  hitMaxTokens: 'досягнуто max_tokens',
  spawned: type => `запущено · ${type}`,
  done: took => `готово · ${took}`,
  stopped: 'зупинено',
  failed: 'збій',
  callDenied: call => `${call}  відхилено`,
  deniedByRule: detail => `відхилено правилом · ${detail}`,
  who: { you: 'ви', main: 'основна', gate: 'дозволи', engine: 'рушій', agent: 'агент' },
}
