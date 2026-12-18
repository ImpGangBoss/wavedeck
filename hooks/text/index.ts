import { en } from './en'
import { uk } from './uk'
import { zhHans } from './zh-Hans'

/** What every language fills: English's shape, each string a string and each function the same function. */
export type Catalogue = typeof en

export const LANGUAGES = ['en', 'uk', 'zh-Hans'] as const
export type Language = (typeof LANGUAGES)[number]

const CATALOGUES: Record<Language, Catalogue> = { en, uk, 'zh-Hans': zhHans }

let current: { language: Language; words: Catalogue } = { language: 'en', words: en }

/** The words of the language the pane speaks now. */
export const tr = () => current.words

export const languageNow = () => current.language

/** The language the `language` option names. */
export const chooseLanguage = (option: string) => setLanguage(languageOf(option))

/** Set once from the options; a test may set its own catalogue, as the pseudo-language that checks the layout does. */
export const setLanguage = (language: Language, words: Catalogue = CATALOGUES[language]) => {
  current = { language, words }
}

/** The `language` option: a language by its tag, or `auto`, the system's language where the runtime knows it, else English. */
export const languageOf = (option: string, locale = systemLocale()): Language => {
  const chosen = LANGUAGES.find(language => language === option)
  if (chosen) return chosen
  if (/^uk\b/i.test(locale)) return 'uk'
  if (/^zh\b/i.test(locale)) return 'zh-Hans'
  return 'en'
}

const systemLocale = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale
  } catch {
    return 'en'
  }
}
