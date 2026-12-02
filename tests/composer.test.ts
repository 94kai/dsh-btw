import { expect, it, vi } from 'vitest'
import { appendTranscriptToDraft } from '../src/client/composer'
import { translate } from '../src/locales'

it('贴回问答只追加原始 Markdown 到可编辑草稿，不替换整份文档或提交', () => {
  const text = '```ts\nconst n = 1\n```'
  const focus = vi.fn(), append = vi.fn(() => 'applied' as const)
  let phase = 'claimed'
  const input = { state: { getSnapshot: () => ({ phase, draft: '已有内容' }) }, focus }
  for (phase of ['claimed', 'adjudicating', 'submitting', 'sending']) {
    expect(() => appendTranscriptToDraft(input, text, append, translate())).toThrow()
  }
  expect(append).not.toHaveBeenCalled()
  phase = 'plain'
  expect(() => appendTranscriptToDraft({ ...input, canInsertReferences: () => false }, text, append, translate())).toThrow()
  expect(append).not.toHaveBeenCalled()
  expect(() => appendTranscriptToDraft(input, text, () => { throw Error('stale binding') }, translate())).toThrow(translate()('error.insertAnswer'))
  for (const result of ['blocked', 'preserved'] as const) {
    expect(() => appendTranscriptToDraft(input, text, () => result, translate())).toThrow()
  }
  expect(focus).not.toHaveBeenCalled()
  appendTranscriptToDraft(input, text, append, translate())
  expect(append).toHaveBeenCalledExactlyOnceWith(`\n${text}`)
  expect(focus).toHaveBeenCalledOnce()
})
