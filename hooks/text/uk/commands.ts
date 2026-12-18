import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('uk')

export const commands: Catalogue['commands'] = {
  usage:
    'Використання: /wavedeck open показує панель, close ховає її, reset починає заново агентів, журнал і лічильники, font пояснює, як отримати значки.',
  closed: 'Wavedeck закрито. /wavedeck відкриє його знову.',
  forgot: 'Wavedeck забув цю сесію: агенти, журнал, перевірки й лічильники починаються заново.',
  notShown: (reason: string) => `Wavedeck ще не показано: ${reason}`,
  opened: 'Wavedeck відкрито. Натисніть рядок, щоб побачити подробиці, або перейдіть до панелі через ctrl+x tab.',
  couldNotDraw: (reason: string) => `Не вдалося відобразити Wavedeck: ${reason}`,
  moreRunning: (amount: number) => `+${amount} ${plural(amount, { one: 'працює', other: 'працюють' })}`,
  tooLow: 'вікно замале для решти',
  legend: 'Легенда',
}
