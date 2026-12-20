/** The replies of /wavedeck, and what the pane says of itself. */
export const commands = {
  usage: 'Usage: /wavedeck open shows the pane, close hides it, reset starts its agents, log and counts again, font tells how to get the icons, limits asks Codex and agy for their limits now, gemini keeps those of Gemini coming.',
  closed: 'Wavedeck closed. /wavedeck opens it again.',
  forgot: 'Wavedeck forgot this session: agents, log, checks and counts start again.',
  notShown: (reason: string) => `Wavedeck is not shown yet: ${reason}`,
  opened: 'Wavedeck opened. Press a row for its details, or focus the pane with ctrl+x tab.',
  noTools: 'No limits to ask for: neither codex nor agy is here.',
  limitsNow: (tool: string, windows: string[]) => `${tool}: ${windows.join(', ')}.`,
  noLimits: (tool: string) => `${tool} gave no limits.`,
  /** By the word agy_limits.py says. */
  gemini: {
    on: 'Wavedeck asked agy for the limits: they appear once you open a conversation in agy. /wavedeck gemini off undoes it.',
    off: 'Wavedeck no longer asks agy for the limits, and its script is gone from the agy folder.',
    taken: 'Nothing was changed: agy already runs a status line command of your own, and it can have only one.',
    absent: 'No agy here: install Antigravity CLI, open it once and try again.',
    failed: 'The settings of agy could not be read or changed: ~/.gemini/antigravity-cli/settings.json',
  },
  couldNotDraw: (reason: string) => `Wavedeck could not draw this: ${reason}`,
  moreRunning: (amount: number) => `+${amount} more running`,
  tooLow: 'the window is too low for the rest',
}
