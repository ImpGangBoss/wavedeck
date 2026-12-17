import type { ClientModule } from 'claude-code'

import { COLORS, setLook, TRACK } from './look'
import type { Look } from './look'
import { mix } from './row'

type Props = { look?: Look; row: string; glyph: string; color: string; motion: 'breathe' | 'spin' | 'flash' }
type Ref = { step: number }

const STEP_MS = { breathe: 150, spin: 100, flash: 60 }
const BREATH = 12
const FLASH = 14

const Sign: ClientModule<Props, { ref: Ref }> = (props, surface) => {
  if (props.look) setLook(props.look)
  const { Text } = surface.elements
  const ref = surface.state?.ref ?? { step: 0 }
  if (surface.state === undefined) {
    if (props.row) surface.onPointer(e => e.type === 'down' && surface.post({ row: props.row }))
    surface.setState({ ref })
    const stop = surface.every(STEP_MS[props.motion], () => {
      if (props.motion === 'flash') {
        ref.step += 1
        if (ref.step >= FLASH || surface.isMotionReduced) stop()
      } else {
        if (surface.isMotionReduced || !surface.isWindowFocused) return
        ref.step += 1
      }
      surface.setState({ ref })
    })
  }
  const frames = [...props.glyph]
  const glyph = props.motion === 'spin' ? (frames[ref.step % frames.length] ?? '●') : props.glyph
  if (surface.isMotionReduced || props.motion === 'spin') return <Text color={props.color}>{glyph}</Text>
  if (props.motion === 'flash') return <Text color={mix(COLORS.glint, props.color, Math.min(1, ref.step / FLASH))}>{glyph}</Text>
  const depth = (1 - Math.cos(((ref.step % BREATH) / BREATH) * 2 * Math.PI)) / 2
  return <Text color={mix(props.color, TRACK, depth * 0.5)}>{glyph}</Text>
}

export default Sign
