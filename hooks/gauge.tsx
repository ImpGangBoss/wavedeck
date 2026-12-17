import type { ClientModule } from 'claude-code'

import { cellsOf } from './bars'
import { setLook } from './look'
import type { Look } from './look'

type Props = {
  look?: Look
  row: string
  glyph: string
  pct: number
  width: number
  own: string
  mark: number | null
  warn: number
  bad?: number
}
type Ref = { from: number; to: number; step: number; breath: number }

const STEP_MS = 50
const STEPS = 10
const BREATH = 36
const BREATHES_FROM = 90
const levelOf = (ref: Ref) => ref.to + (ref.from - ref.to) * (1 - ref.step / STEPS) ** 3

const Gauge: ClientModule<Props, { ref: Ref }> = (props, surface) => {
  if (props.look) setLook(props.look)
  const { Box, Text } = surface.elements
  const ref = surface.state?.ref ?? { from: 0, to: props.pct, step: 0, breath: 0 }
  if (props.pct !== ref.to) {
    ref.from = levelOf(ref)
    ref.to = props.pct
    ref.step = 0
  }
  if (surface.isMotionReduced) ref.step = STEPS
  if (surface.state === undefined) {
    if (props.row) surface.onPointer(e => e.type === 'down' && surface.post({ row: props.row }))
    surface.setState({ ref })
    surface.every(STEP_MS, () => {
      if (ref.step < STEPS) ref.step += 1
      else if (ref.to >= BREATHES_FROM && surface.isWindowFocused && !surface.isMotionReduced) {
        ref.breath = (ref.breath + 1) % BREATH
        if (ref.breath % 3 !== 0) return
      } else return
      surface.setState({ ref })
    })
  }
  const dim = ref.to >= BREATHES_FROM && !surface.isMotionReduced ? (1 - Math.cos((ref.breath / BREATH) * 2 * Math.PI)) / 2 : 0
  return (
    <Box>
      {cellsOf(props.glyph, levelOf(ref), props.width, props.own, dim, props.mark, props.warn, props.bad).map(cell => (
        <Text color={cell.color}>{cell.text}</Text>
      ))}
    </Box>
  )
}

export default Gauge
