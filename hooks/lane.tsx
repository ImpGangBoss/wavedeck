import type { ClientModule } from 'claude-code'

import { setLook, TRACK } from './look'
import type { Look } from './look'
import { mix } from './row'

type Props = { look?: Look; row: string; from: number; to: number; width: number; color: string; light: string; glyph: string }
type Ref = { step: number; length: number }

const STEP_MS = 120
/** Steps the light rests before it starts again. */
const REST = 6
/** The whole way takes this many steps at most, however long the line is. */
const MOST_STEPS = 24

const Lane: ClientModule<Props, { ref: Ref }> = (props, surface) => {
  if (props.look) setLook(props.look)
  const { Box, Text } = surface.elements
  const ref = surface.state?.ref ?? { step: 0, length: 1 }
  ref.length = props.to - props.from
  if (surface.state === undefined) {
    if (props.row) surface.onPointer(e => e.type === 'down' && surface.post({ row: props.row }))
    surface.setState({ ref })
    surface.every(STEP_MS, () => {
      if (surface.isMotionReduced || !surface.isWindowFocused) return
      ref.step = (ref.step + 1) % (Math.min(ref.length, MOST_STEPS) + REST)
      surface.setState({ ref })
    })
  }
  const pace = Math.max(1, ref.length / MOST_STEPS)
  const tail = Math.ceil(3 * pace)
  const parts: { text: string; color: string }[] = []
  for (let i = 0; i < props.width; i += 1) {
    const isLit = i >= props.from && i < props.to
    const behind = Math.floor(ref.step * pace) - (i - props.from)
    const color = !isLit
      ? TRACK
      : surface.isMotionReduced || behind < 0 || behind >= tail
        ? props.color
        : mix(props.light, props.color, behind / tail)
    const text = isLit ? props.glyph : '─'
    const last = parts[parts.length - 1]
    if (last && last.color === color && last.text.endsWith(text)) last.text += text
    else parts.push({ text, color })
  }
  return (
    <Box>
      {parts.map(part => (
        <Text color={part.color}>{part.text}</Text>
      ))}
    </Box>
  )
}

export default Lane
