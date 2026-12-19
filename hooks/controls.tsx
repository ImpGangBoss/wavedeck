import type { Switches } from '../types'
import type { Panel } from './drawing'
import { ICON, LABEL, QUIET } from './look'
import { widthOf } from './row'
import { tr } from './text'

type Switch = { name: keyof Switches; word: string; on: string; off: string }

const SWITCHES = (): Switch[] => [
  { name: 'notifications', word: tr().frame.notify, on: ICON.notifyOn, off: ICON.notifyOff },
  { name: 'sound', word: tr().frame.sound, on: ICON.soundOn, off: ICON.soundOff },
]

/** `named`: the words alone, where the editor's face draws a button as a name. */
type Form = 'words' | 'signs' | 'named'
type Fit = Form | 'none'

/** A switch says what it is and, when off, that it is: `✉ notify`, `♪ sound off`. */
const switchText = (item: Switch, isOn: boolean, form: Form) => {
  const sign = isOn ? item.on : item.off
  const words = isOn ? item.word : tr().frame.off(item.word)
  if (form === 'named') return words
  return form === 'signs' ? sign : `${sign} ${words}`
}

const SWITCH_GAP = 2

export const switchesWidth = (switches: Switches | null, fit: Fit) =>
  switches && fit !== 'none' ? SWITCHES().reduce((sum, item, index) => sum + widthOf(switchText(item, switches[item.name], fit)) + (index > 0 ? SWITCH_GAP : 0), 0) : 0

/** The richest form that leaves `least` cells of the room, else nothing: `forms` from the richest down. */
export const fitOf = (switches: Switches | null, room: number, least: number, forms: Form[]): Fit =>
  forms.find(form => room - switchesWidth(switches, form) >= least) ?? 'none'

/** The switches, each a button that flips it; nothing where notifications are off or there is no room. */
export const switchButtons = (panel: Panel, fit: Fit): unknown[] => {
  const { switches, env } = panel.drawing
  const { Box, Button, Text } = panel.drawing.elements
  if (!switches || fit === 'none') return []
  return SWITCHES().flatMap((item, index) => {
    const isOn = switches[item.name]
    const text = switchText(item, isOn, fit)
    return [
      // A gap of cells, not of spaces, which a proportional face would narrow.
      ...(index > 0 ? [<Box key={`switch-gap-${item.name}`} width={SWITCH_GAP} flexShrink={0} />] : []),
      // A plain button is as wide as its label: the label is what it shows.
      <Button key={`switch-${item.name}`} plain label={text} onPress={() => env.flip?.(item.name)}>
        <Text color={isOn ? LABEL : QUIET}>{text}</Text>
      </Button>,
    ]
  })
}
