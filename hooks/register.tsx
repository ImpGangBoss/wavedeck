import type { EngineInterface, Register } from 'claude-code'

import { BOXED_BUTTONS } from './cards/boxed'
import { collect, refreshStatus, resetAll } from './collect'
import { faultKey, parseConfig } from './core'
import { chooseLanguage, tr } from './text'
import { FONT_HELP } from './font'
import { noteFocus } from './notify'
import { openPane, paint, PANE } from './pane'
import type { Env } from './pane'
import { askLimits, noteDrawn, switchGemini } from './start'
import { flipSwitch, getSnap, updateDotnet, updateOpen } from './store'
import { dotnetRun, setLook } from './view'

const toggle = ($: EngineInterface, row: string) => updateOpen($, open => ({ row: open.row === row ? null : row }))

/** The same lines may stand both in the result and in its text, so only the longest piece is read. */
async function keepDotnetRun($: EngineInterface, ran: { result?: unknown; text?: unknown }) {
  const fields = [...Object.values((ran.result ?? {}) as Record<string, unknown>), ran.text]
  const pieces = fields.filter((value): value is string => typeof value === 'string' && value.includes('Passed:'))
  const longest = pieces.sort((a, b) => b.length - a.length)[0] ?? ''
  const run = dotnetRun(longest, await $.clock.now())
  if (!run) return
  await updateDotnet($, () => run)
  const project = (await getSnap($))?.place?.root
  if (project) await $.store.set(`dotnet:${project}`, run)
}

export const register: Register = (on, options) => {
  const cfg = parseConfig(options)
  setLook({ icons: cfg.icons, palette: cfg.palette })
  chooseLanguage(cfg.language)
  const isStill = !cfg.motion
  const faulted = new Set<string>()

  // The start hook of the data also seats the pane: the engine takes one handler of an event without a matcher.
  collect(on, cfg)

  on('command.run', { command: 'wavedeck' }, async ($, e) => {
    const [verb = 'open', more] = e.args.trim().split(/\s+/).filter(Boolean)
    const words = tr().commands
    if (verb === 'close') {
      await $.ui.close({ id: PANE })
      return { text: words.closed }
    }
    if (verb === 'reset') {
      await resetAll($)
      await refreshStatus($, cfg)
      return { text: words.forgot }
    }
    if (verb === 'font') return { text: FONT_HELP }
    if (verb === 'limits') return { text: await askLimits($) }
    if (verb === 'gemini' && (!more || more === 'off')) return { text: await switchGemini($, more !== 'off') }
    if (verb !== 'open') return { text: words.usage }
    const opened = await openPane($, cfg.paneColumns)
    if (!opened.isPlaced) return { text: words.notShown(opened.reason) }
    return { text: words.opened }
  })

  // The API types are written per system, and only those of Windows know PowerShell.
  on('tool.call', { tool: ['Bash', 'PowerShell' as 'Bash'] }, async ($, e, next) => {
    const ran = await next(e)
    const command = String((e as { command?: unknown }).command ?? '')
    if (/\bdotnet\b[^|;&]*\btest\b/.test(command)) {
      try {
        await keepDotnetRun($, ran as { result?: unknown; text?: unknown })
      } catch {
        // The command has run: a result that can't be kept must not look like a failed command.
      }
    }
    return ran
  })

  // A press on a moving part, which no button can hold.
  on('ui.message', async ($, e, next) => {
    const data = e.data as { row?: unknown; focus?: unknown } | null
    if (typeof data?.row === 'string' && data.row) await toggle($, data.row)
    // A moving part says that the window lost the focus or got it back.
    if (typeof data?.focus === 'boolean') await noteFocus($, cfg, data.focus)
    return next(e)
  })

  on('ui.fault', async ($, e, next) => {
    const key = faultKey(e.surface, e.module)
    if (e.requestId === PANE && !faulted.has(key)) {
      faulted.add(key)
      $.ui.log(`wavedeck: ${e.module} faulted on ${e.surface} (${e.phase}: ${e.reason}); drawing it without motion`)
      $.ui.invalidate('ui.render')
    }
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e)
    try {
      noteDrawn(await $.clock.now())
      const env: Env = {
        isStill,
        faulted,
        icons: cfg.icons,
        advisorLabel: cfg.architectLabel,
        press: row => toggle($, row),
        flip: name => flipSwitch($, name),
        isNotifying: cfg.notify !== 'off',
      }
      try {
        return await paint($, e, els, env)
      } catch (error) {
        // Claude Code before 2.1.352 takes no Box inside a Button: there a row's name alone is the button, and the cards draw whole.
        const reason = error instanceof Error ? error.message : String(error)
        if (e.surface !== 'desktop' || !/not <Box>/.test(reason) || faulted.has(BOXED_BUTTONS)) throw error
        faulted.add(BOXED_BUTTONS)
        $.ui.log('wavedeck: only the name of a row is its button: this Claude Code takes no Box inside a Button')
        return await paint($, e, els, env)
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      $.ui.log(`wavedeck: drawing failed: ${reason}`)
      const { Text } = els
      return <Text color="warning">{tr().commands.couldNotDraw(reason)}</Text>
    }
  })
}
