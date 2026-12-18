import { expect, it, vi } from 'vitest'
import { loadCompletedBubbles, saveCompletedBubbles } from '../src/client/bubble-cache'
import { BubbleStore, type Bubble, type SideTransport } from '../src/client/bubbles'
import { boundHistory, MAX_HISTORY_LENGTH } from '../src/shared'

function tab(initial: string | null = null) {
  let value = initial
  return { getItem: () => value, setItem: (_key: string, next: string) => { value = next }, removeItem: () => { value = null } }
}
const first = { question: 'first?', answer: 'first answer' }
const current: Bubble = { id: 'bubble-001', sessionId: 'parent-A', question: 'and then?', answer: 'second answer', phase: 'done', reference: 'quoted', history: [first] }
const tick = () => new Promise<void>(resolve => setImmediate(resolve))

it('刷新只恢复已完成的问答、原引用与 nativeThread；追问复用远端线程，不重传历史', async () => {
  const cache = tab()
  const native = { ...current, nativeThread: true as const }
  const history = [first, { question: current.question, answer: current.answer }]
  for (const phase of ['answering', 'error'] as const) {
    saveCompletedBubbles(cache, [
      { ...native, phase, question: 'UNFINISHED', answer: '', error: 'private error', history },
      { ...current, id: 'bubble-002', sessionId: 'parent-B', phase: 'closing' },
    ])
    expect(cache.getItem()).not.toMatch(/UNFINISHED|private error|parent-B/)
    expect(loadCompletedBubbles(cache)).toEqual([native])
  }
  const run = vi.fn<SideTransport['run']>().mockResolvedValue({ kind: 'success', text: 'third answer' })
  const close = vi.fn<SideTransport['close']>().mockResolvedValue({ kind: 'success', text: '' })
  const restored = new BubbleStore({ run, close }, undefined, loadCompletedBubbles(cache))
  expect(run).not.toHaveBeenCalled()
  await restored.followUp(current.id, 'after refresh?')
  expect(run).toHaveBeenCalledWith('parent-A', expect.not.stringMatching(/^bubble-001$/), 'after refresh?', expect.any(AbortSignal), 'quoted', { threadId: current.id, resume: true })
  await tick()
  expect(restored.getSnapshot()).toMatchObject([{ id: current.id, history, answer: 'third answer', nativeThread: true }])
  await restored.close(current.id)
  saveCompletedBubbles(cache, [])
  expect(cache.getItem()).toBeNull()
})

it('旧缓存可见且只在迁移未成功时发送有界历史；成功后首次刷新不再发送', async () => {
  const answer = `start${'😀'.repeat(MAX_HISTORY_LENGTH)}end`
  const old = { ...current, answer }
  const cache = tab(JSON.stringify([{ id: old.id, sessionId: old.sessionId, reference: old.reference, turns: [first, { question: old.question, answer }] }]))
  expect(loadCompletedBubbles(cache)).toEqual([old])
  const run = vi.fn<SideTransport['run']>().mockResolvedValueOnce({ kind: 'error', text: 'failed migration' })
    .mockResolvedValue({ kind: 'success', text: 'native answer' })
  const close = vi.fn<SideTransport['close']>().mockResolvedValue({ kind: 'success', text: '' })
  const store = new BubbleStore({ run, close }, undefined, loadCompletedBubbles(cache))
  store.subscribe(() => saveCompletedBubbles(cache, store.getSnapshot()))
  const seed = boundHistory([first, { question: old.question, answer }])
  expect(seed).toHaveLength(1)
  expect(seed[0]!.answer).toMatch(/^start😀+…😀+end$/u)

  await store.followUp(old.id, 'initial attempt')
  await tick()
  expect(run.mock.calls[0]![5]).toEqual({ threadId: old.id, history: seed })
  expect(loadCompletedBubbles(cache)).toEqual([old])
  await store.followUp(old.id, 'retry migration')
  await tick()
  expect(run.mock.calls[1]![1]).not.toBe(run.mock.calls[0]![1])
  expect(run.mock.calls[1]![5]).toEqual({ threadId: old.id, history: seed })
  expect(loadCompletedBubbles(cache)).toMatchObject([{
    id: old.id, nativeThread: true, question: 'retry migration', answer: 'native answer', history: [first, { question: old.question, answer }],
  }])
  const restored = new BubbleStore({ run, close }, undefined, loadCompletedBubbles(cache))
  await restored.followUp(old.id, 'follow up without seeding')
  expect(run.mock.calls[2]![5]).toEqual({ threadId: old.id, resume: true })
})

it('非法缓存、安全模式或配额不足不影响旁问；运行标识不进入恢复状态', () => {
  const row = { id: current.id, sessionId: 'parent-A', turns: [first], phase: 'answering', requestId: 'never-restore', nativeThread: 'true' }
  const rows = [null, {}, { ...row, turns: [{ question: 'x', answer: 123 }] }, { ...row, reference: 17 }, row, { ...row, sessionId: 'parent-B' }]
  const restored = loadCompletedBubbles(tab(JSON.stringify(rows)))
  expect(restored).toHaveLength(1)
  expect(restored[0]).toMatchObject({ sessionId: 'parent-A', phase: 'done', ...first })
  expect(restored[0]).not.toHaveProperty('requestId')
  expect(restored[0]).not.toHaveProperty('nativeThread')
  expect(loadCompletedBubbles(tab('broken JSON'))).toEqual([])
  const unavailable = () => { throw new Error('storage denied') }
  const denied = { getItem: unavailable, setItem: unavailable, removeItem: unavailable }
  expect(loadCompletedBubbles(denied)).toEqual([])
  expect(() => saveCompletedBubbles(denied, [current])).not.toThrow()
})

it('缓存容量受限时保留最新完整一轮，不截断内存中的回答', () => {
  const cache = tab()
  const huge = { question: 'huge', answer: 'a'.repeat(1_000_000) }
  const native = { ...current, nativeThread: true as const, history: [huge] }
  saveCompletedBubbles(cache, [native])
  expect(loadCompletedBubbles(cache)).toEqual([{ ...native, history: [] }])
  expect(huge.answer).toHaveLength(1_000_000)
})

it('停止一轮不是关闭整窗，等待确认或重试时刷新仍返回之前成功的答案', () => {
  const cache = tab()
  for (const phase of ['closing', 'error'] as const) {
    saveCompletedBubbles(cache, [{ ...current, nativeThread: true, phase, closeFailed: phase === 'error', stopping: true, answer: 'not confirmed' }])
    expect(loadCompletedBubbles(cache)).toEqual([{ ...current, nativeThread: true, ...first, history: [] }])
  }
})

it('跨会话缓存满时优先保留刚续聊的旧窗，恢复后不改变窗口显示顺序', async () => {
  const cache = tab()
  const rows = Array.from({ length: 61 }, (_, i) => ({
    ...current, id: `bubble-${String(i).padStart(3, '0')}`, sessionId: `parent-${Math.floor(i / 16)}`, lastAnsweredAt: i,
  }))
  const store = new BubbleStore({ run: async () => ({ kind: 'success', text: 'just answered' }), close: vi.fn() }, undefined, rows)
  await store.followUp(rows[0]!.id, 'newest turn')
  await new Promise(resolve => setImmediate(resolve))
  saveCompletedBubbles(cache, store.getSnapshot())
  const saved = loadCompletedBubbles(cache)
  expect(saved).toHaveLength(60)
  expect(saved[0]).toMatchObject({ id: rows[0]!.id, answer: 'just answered' })
  expect(saved.map(b => b.id)).not.toContain(rows[1]!.id)
})

it('手动标题随已完成问答缓存保存和恢复，非法标题不进入内存状态', () => {
  const cache = tab()
  const titled = { ...current, title: '自定义旁问标题' }
  saveCompletedBubbles(cache, [titled])
  expect(loadCompletedBubbles(cache)).toEqual([titled])
  const restored = new BubbleStore({ run: vi.fn(), close: vi.fn() }, undefined, loadCompletedBubbles(cache))
  expect(restored.getSnapshot()[0]?.title).toBe('自定义旁问标题')
  restored.rename(current.id, '新标题')
  expect(restored.getSnapshot()[0]?.title).toBe('新标题')
  restored.rename(current.id, '   ')
  expect(restored.getSnapshot()[0]?.title).toBeUndefined()
  const row = { id: current.id, sessionId: 'parent-A', title: 123, turns: [first] }
  expect(loadCompletedBubbles(tab(JSON.stringify([row])))).toEqual([])
})
