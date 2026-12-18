import type { EngineInterface, Register } from 'claude-code'

import { collect, refreshStatus, resetAll } from './collect'
import { faultKey, parseConfig } from './core'
import { languageOf, setLanguage } from './text'
import { FONT_HELP } from './font'
import { openPane, paint, PANE } from './pane'
import type { Env } from './pane'
import { noteDrawn } from './start'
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

const USAGE = 'Usage: /wavedeck open shows the pane, close hides it, reset starts its agents, log and counts again, font tells how to get the icons.'

export const register: Register = (on, options) => {
  const cfg = parseConfig(options)
  setLook({ icons: cfg.icons, palette: cfg.palette })
  setLanguage(languageOf(cfg.language))
  const isStill = !cfg.motion
  const faulted = new Set<string>()

  // The start hook of the data also seats the pane: the engine takes one handler of an event without a matcher.
  collect(on, cfg)

  on('command.run', { command: 'wavedeck' }, async ($, e) => {
    const verb = e.args.trim().split(/\s+/)[0] || 'open'
    if (verb === 'close') {
      await $.ui.close({ id: PANE })
      return { text: 'Wavedeck closed. /wavedeck opens it again.' }
    }
    if (verb === 'reset') {
      await resetAll($)
      await refreshStatus($, cfg)
      return { text: 'Wavedeck forgot this session: agents, log, checks and counts start again.' }
    }
    if (verb === 'font') return { text: FONT_HELP }
    if (verb !== 'open') return { text: USAGE }
    const opened = await openPane($, cfg.paneColumns)
    if (!opened.isPlaced) return { text: `Wavedeck is not shown yet: ${opened.reason}` }
    return { text: 'Wavedeck opened. Press a row for its details, or focus the pane with ctrl+x tab.' }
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
    const row = (e.data as { row?: unknown } | null)?.row
    if (typeof row === 'string' && row) await toggle($, row)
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
      return await paint($, e, els, env)
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      $.ui.log(`wavedeck: drawing failed: ${reason}`)
      const { Text } = els
      return <Text color="warning">{`Wavedeck could not draw this: ${reason}`}</Text>
    }
  })
}
