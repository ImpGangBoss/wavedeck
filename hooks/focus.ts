import type { JsonValue } from 'claude-code'

type Reporter = { readonly isWindowFocused: boolean; post: (data: JsonValue) => void }

/** The focus each moving part last told, by its surface: a surface keeps its object for as long as the part is drawn. */
const told = new WeakMap<object, boolean>()

/**
 * Tells the hooks when the window loses the focus or gets it back, so that a wait is told aloud only to a person who is
 * not looking. A part starts out assuming the focus, as a surface that does not report it says it has it.
 */
export const followFocus = (surface: Reporter) => {
  const before = told.get(surface) ?? true
  told.set(surface, surface.isWindowFocused)
  if (before !== surface.isWindowFocused) surface.post({ focus: surface.isWindowFocused })
}
