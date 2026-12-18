import type { Catalogue } from '..'

/** 通知的内容。 */
export const notify: Catalogue['notify'] = {
  doneAfter: took => `Claude 已完成，用时 ${took}`,
}
