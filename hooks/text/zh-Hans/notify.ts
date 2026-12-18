import type { Catalogue } from '..'

/** 通知的内容。 */
export const notify: Catalogue['notify'] = {
  doneAfter: took => `Claude 已完成，用时 ${took}`,
  limitRunsOut: (limit, at, resets) => `按当前速度，${limit}限额将在 ${at} 左右用完，早于 ${resets} 的重置`,
}
