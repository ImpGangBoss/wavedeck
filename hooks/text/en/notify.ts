/** What a notification says. */
export const notify = {
  doneAfter: (took: string) => `Claude is done after ${took}`,
  /** `limit` is the window's name, `at` when it runs out at the recent pace, `resets` when it starts anew. */
  limitRunsOut: (limit: string, at: string, resets: string) => `The ${limit} limit runs out about ${at} at this pace, before it resets at ${resets}`,
}
