import type { Catalogue } from '..'
import { pluralFor } from '../plural'

const plural = pluralFor('uk')

export const frame: Catalogue['frame'] = {
  legend: 'легенда',
  hideLegend: 'приховати легенду',
  notify: 'сповіщення',
  sound: 'звук',
  off: (word: string) => `${word} вимкнено`,
  chartAlt: (readings: number, peak: number) =>
    `графік: ${readings} ${plural(readings, { one: 'вимірювання', few: 'вимірювання', many: 'вимірювань', other: 'вимірювання' })}, найвище — ${peak}% висоти`,
}
