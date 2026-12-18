import { pluralFor } from '../plural'

const plural = pluralFor('en')

/** The pane's frame: its bottom line, the legend's button and the switches. */
export const frame = {
  legend: 'legend',
  hideLegend: 'hide legend',
  notify: 'notify',
  sound: 'sound',
  /** A switch that is off: `sound off`. */
  off: (word: string) => `${word} off`,
  /** What a chart says where it is drawn as a picture. */
  chartAlt: (readings: number, peak: number) =>
    `a chart of ${readings} ${plural(readings, { one: 'reading', other: 'readings' })}, the highest at ${peak}% of its height`,
}
