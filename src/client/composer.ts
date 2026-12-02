import type { BtwTranslate } from '../locales'

interface DraftInput {
  state: { getSnapshot(): { draft: string; phase: string } }
  focus?(): void
  canInsertReferences?(): boolean
}

/** 只追加正文，不把含引用芯片的语义草稿读成纯文本再整体替换。 */
export function appendTranscriptToDraft(
  input: DraftInput,
  transcript: string,
  append: (text: string) => 'applied' | 'preserved' | 'blocked',
  t: BtwTranslate,
): void {
  const { phase, draft } = input.state.getSnapshot()
  if (phase === 'claimed') throw new Error(t('error.composerMode'))
  if (phase !== 'plain') throw new Error(t('error.composerBusy'))
  if (!transcript || input.canInsertReferences?.() === false) throw new Error(t('error.insertAnswer'))
  // 宿主追加一个换行。已有草稿时留空行，让问答记录另起一段。
  const separator = draft && !/[\r\n]$/.test(draft) ? '\n' : ''
  let applied = false
  try {
    applied = append(separator + transcript) === 'applied'
  } catch {
    // 点击时宿主可能已释放了这个窗口原先绑定的会话，不能重定向到当前会话。
  }
  if (!applied) throw new Error(t('error.insertAnswer'))
  input.focus?.()
}
