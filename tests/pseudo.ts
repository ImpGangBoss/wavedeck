import { en } from '../hooks/text/en'
import type { Catalogue } from '../hooks/text'

/** Every Latin letter as its fullwidth form (Ａ, ｂ): each takes two cells, as Chinese does, so a layout that counts
 * characters instead of cells spills, and a word left out of the catalogue stands out narrow among wide ones. */
export const widen = (text: string) =>
  text.replace(/[A-Za-z]/g, letter => String.fromCodePoint(letter.codePointAt(0)! - 0x21 + 0xff01))

const pseudoOf = <T>(value: T): T => {
  if (typeof value === 'string') return widen(value) as T
  if (typeof value === 'function') return ((...args: unknown[]) => widen(String((value as (...a: unknown[]) => unknown)(...args)))) as T
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, pseudoOf(inner)])) as T
  return value
}

/** English, every letter wide: the catalogue the layout tests draw with. */
export const PSEUDO: Catalogue = pseudoOf(en)
