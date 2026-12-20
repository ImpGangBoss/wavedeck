import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('uk')

export const commands: Catalogue['commands'] = {
  usage:
    'Використання: /wavedeck open показує панель, close ховає її, reset починає заново агентів, журнал і лічильники, font пояснює, як отримати значки, limits питає ліміти в Codex та agy зараз, gemini отримує ліміти Gemini й надалі.',
  closed: 'Wavedeck закрито. /wavedeck відкриє його знову.',
  forgot: 'Wavedeck забув цю сесію: агенти, журнал, перевірки й лічильники починаються заново.',
  notShown: (reason: string) => `Wavedeck ще не показано: ${reason}`,
  opened: 'Wavedeck відкрито. Натисніть рядок, щоб побачити подробиці, або перейдіть до панелі через ctrl+x tab.',
  noTools: 'Питати ліміти немає в кого: ні codex, ні agy тут немає.',
  limitsNow: (tool: string, windows: string[]) => `${tool}: ${windows.join(', ')}.`,
  noLimits: (tool: string) => `${tool} не повідомив лімітів.`,
  gemini: {
    on: 'Wavedeck попросив agy про ліміти: вони з’являться, щойно ви відкриєте розмову в agy. /wavedeck gemini off скасує це.',
    off: 'Wavedeck більше не питає agy про ліміти, його скрипт прибрано з теки agy.',
    taken: 'Нічого не змінено: agy вже має вашу власну команду рядка стану, а вона може бути лише одна.',
    absent: 'agy тут немає: встановіть Antigravity CLI, відкрийте його раз і спробуйте знову.',
    failed: 'Не вдалося прочитати або змінити налаштування agy: ~/.gemini/antigravity-cli/settings.json',
  },
  couldNotDraw: (reason: string) => `Не вдалося відобразити Wavedeck: ${reason}`,
  moreRunning: (amount: number) => `+${amount} ${plural(amount, { one: 'працює', other: 'працюють' })}`,
  tooLow: 'вікно замале для решти',
}
