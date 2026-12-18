/** The replies of /wavedeck, and what the pane says of itself. */
export const commands = {
  usage: 'Usage: /wavedeck open shows the pane, close hides it, reset starts its agents, log and counts again, font tells how to get the icons.',
  closed: 'Wavedeck closed. /wavedeck opens it again.',
  forgot: 'Wavedeck forgot this session: agents, log, checks and counts start again.',
  notShown: (reason: string) => `Wavedeck is not shown yet: ${reason}`,
  opened: 'Wavedeck opened. Press a row for its details, or focus the pane with ctrl+x tab.',
  couldNotDraw: (reason: string) => `Wavedeck could not draw this: ${reason}`,
  moreRunning: (amount: number) => `+${amount} more running`,
  tooLow: 'the window is too low for the rest',
  legend: 'Legend',
}
