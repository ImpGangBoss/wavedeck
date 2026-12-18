import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('uk')

export const alerts: Catalogue['alerts'] = {
  waitedFor: (duration: string, since: string) => `уже ${duration}, з ${since}`,
  waitsForYou: 'Чекає на вас',
  answerInChat: 'Дайте відповідь у чаті — звідти сесія й продовжиться.',
  memoryRunsOut: 'Памʼять закінчується',
  memory: 'Памʼять',
  memoryUsed: (used: string, total: string) => `${used} з ${total} ГБ`,
  memoryHeld: (used: string, total: string, program: string, held: string) => `${used} з ${total} ГБ, ${program} займає ${held} ГБ`,
  unityWaitsForAnswer: 'Unity чекає на відповідь',
  unityWaits: 'Unity чекає',
  unityNotResponding: 'Unity не відповідає',
  unityStuck: 'Unity завис',
  scriptErrors: (amount: number) =>
    `${amount} ${plural(amount, { one: 'помилка в скриптах', few: 'помилки в скриптах', many: 'помилок у скриптах', other: 'помилки в скриптах' })}`,
  compileErrors: (amount: number) => `${amount} ${plural(amount, { one: 'помилка', few: 'помилки', many: 'помилок', other: 'помилки' })} CS`,
  lastScriptsRun: 'Unity і далі виконує останні скрипти, що скомпілювалися.',
  testsFailed: (amount: number, suite: string) =>
    plural(amount, {
      one: `${amount} тест ${suite} не пройшов`,
      few: `${amount} тести ${suite} не пройшли`,
      many: `${amount} тестів ${suite} не пройшли`,
      other: `${amount} тесту ${suite} не пройшли`,
    }),
  failed: (amount: number) => `провалено ${amount}`,
  contextFull: (percent: number) => `Контекст заповнено на ${percent}%`,
  context: (percent: number) => `Контекст ${percent}%`,
  runCompact: 'виконайте /compact, щоб звільнити місце',
  claudeSpend: 'Ліміт витрат Claude',
  claudeLimit: (span: string) => `Claude ${span}`,
  codexLimit: (span: string) => `Codex ${span}`,
  used: (percent: number) => `використано ${percent}%`,
  diskLeft: (letter: string, free: string) => `На диску ${letter} лишилося ${free} ГБ`,
  disk: (letter: string, free: string) => `Диск ${letter} ${free} ГБ`,
}
