import { webcrypto } from 'node:crypto'
import { afterEach, expect, it, vi } from 'vitest'
import { BubbleStore, MAX_THREAD_TURNS, SideRequestNotStartedError, type Bubble, type SideTransport } from '../src/client/bubbles'
import { boundHistory, MAX_HISTORY_LENGTH, MAX_QUESTION_LENGTH, parseRequest, type SideResult, type SideTurn } from '../src/shared'
import { SideJobs } from '../src/server/jobs'
import { translate } from '../src/locales'

const tick = () => new Promise<void>(resolve => setImmediate(resolve))
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

it('满额关闭挂起时五秒返回，迟到释放不会自动提交已拒绝的问题', async () => {
  const run = vi.fn().mockResolvedValue({ kind: 'success', text: '回答' })
  let finishClose!: (value: { kind: 'success'; text: string }) => void
  const pending = new Promise<{ kind: 'success'; text: string }>(resolve => { finishClose = resolve })
  const store = new BubbleStore({ run, close: () => pending })
  for (let index = 0; index < 20; index++) { await store.ask('A', '问题'); await tick() }
  vi.useFakeTimers()
  const rejected = expect(store.ask('A', '等待超时的问题')).rejects.toThrow('上限')
  await vi.advanceTimersByTimeAsync(5_000)
  await rejected
  expect(store.getSnapshot()).toHaveLength(20)
  expect(run).toHaveBeenCalledTimes(20)
  finishClose({ kind: 'success', text: '' })
  await vi.advanceTimersByTimeAsync(0)
  expect(store.getSnapshot()).toHaveLength(19)
  expect(run).toHaveBeenCalledTimes(20)
  await store.ask('A', '用户重新提交')
  await vi.advanceTimersByTimeAsync(0)
  expect(run).toHaveBeenCalledTimes(21)
})

it('等待腾出气泡空间时卸载，不启动等待中的问题', async () => {
  const run = vi.fn().mockResolvedValue({ kind: 'success', text: '回答' })
  let finishClose!: (value: { kind: 'success'; text: string }) => void
  const pending = new Promise<{ kind: 'success'; text: string }>(resolve => { finishClose = resolve })
  const store = new BubbleStore({ run, close: () => pending })
  for (let index = 0; index < 20; index++) { await store.ask('A', '问题'); await tick() }
  const rejected = expect(store.ask('A', '等待腾出空间')).rejects.toThrow('已停止')
  const unload = store.dispose()
  finishClose({ kind: 'success', text: '' })
  await unload
  await rejected
  expect(run).toHaveBeenCalledTimes(20)
  expect(store.getSnapshot()).toEqual([])
})

it('等待旧气泡关闭后重新检查全局八路额度', async () => {
  const run = vi.fn().mockResolvedValue({ kind: 'success', text: '回答' })
  let finishClose!: (value: { kind: 'success'; text: string }) => void
  const pending = new Promise<{ kind: 'success'; text: string }>(resolve => { finishClose = resolve })
  const store = new BubbleStore({ run, close: () => pending })
  for (let index = 0; index < 20; index++) { await store.ask('A', '问题'); await tick() }
  const rejected = expect(store.ask('A', '等待腾出空间')).rejects.toThrow('较多')
  run.mockImplementation(() => new Promise(() => {}))
  for (let index = 0; index < 8; index++) await store.ask('B', '等待回答')
  finishClose({ kind: 'success', text: '' })
  await rejected
  expect(run).toHaveBeenCalledTimes(28)
  expect(store.getSnapshot().filter(item => item.sessionId === 'A')).toHaveLength(19)
})

it.each(['zh', 'en'] as const)('持续关闭失败时总量有界，保留答案且只限制当前会话（%s）', async locale => {
  const run = vi.fn().mockResolvedValue({ kind: 'success', text: '需要保留的答案' })
  const close = vi.fn().mockResolvedValue({ kind: 'error', text: '清理失败' })
  const store = new BubbleStore({ run, close }, translate(locale))
  for (let index = 0; index < 20; index++) {
    await store.ask('A', `问题 ${index}`)
    await tick()
  }
  const first = store.getSnapshot()[0]!
  const message = locale === 'zh'
    ? '当前会话的旁问气泡已达上限，请先关闭旧气泡；关闭失败的气泡可重试。'
    : 'This session has reached its bubble limit. Close older bubbles first; retry any failed closures.'
  for (let index = 0; index < 100; index++) await expect(store.ask('A', '超额问题')).rejects.toThrow(message)
  await tick()
  expect(store.getSnapshot()).toHaveLength(20)
  expect(store.getSnapshot().every(item => item.answer === '需要保留的答案')).toBe(true)
  expect(store.getSnapshot()[0]).toMatchObject({ id: first.id, closeFailed: true })
  expect(run).toHaveBeenCalledTimes(20)
  await store.ask('B', '另一个会话')
  await tick()
  expect(store.getSnapshot().filter(item => item.sessionId === 'B')).toHaveLength(1)
  close.mockResolvedValue({ kind: 'success', text: '' })
  await store.close(first.id)
  await expect(store.ask('A', '清理后继续提问')).resolves.toEqual(expect.any(String))
  await tick()
  expect(run).toHaveBeenCalledTimes(22)
  expect(store.getSnapshot().some(item => item.id === first.id)).toBe(false)
})

it('传输断开时反复提问不会持续增加错误气泡', async () => {
  const run = vi.fn().mockRejectedValue(new Error('连接断开'))
  const close = vi.fn().mockRejectedValue(new Error('连接断开'))
  const store = new BubbleStore({ run, close })
  for (let index = 0; index < 20; index++) { await store.ask('A', '问题'); await tick() }
  for (let index = 0; index < 100; index++) await expect(store.ask('A', '问题')).rejects.toThrow('上限')
  await tick()
  expect(store.getSnapshot()).toHaveLength(20)
  expect(run).toHaveBeenCalledTimes(20)
})

it('总量包括关闭中与回答中气泡，迟到清理成功后恢复容量', async () => {
  const run = vi.fn().mockResolvedValue({ kind: 'success', text: '回答' })
  let finishClose!: (value: { kind: 'success'; text: string }) => void
  const pendingClose = new Promise<{ kind: 'success'; text: string }>(resolve => { finishClose = resolve })
  const store = new BubbleStore({ run, close: () => pendingClose })
  for (let index = 0; index < 19; index++) { await store.ask('A', '问题'); await tick() }
  run.mockImplementation(() => new Promise(() => {}))
  await store.ask('A', '等待回答')
  const admission = store.ask('A', '清理后才能启动的问题')
  await tick()
  expect(store.getSnapshot().filter(item => item.phase === 'closing')).toHaveLength(1)
  expect(store.getSnapshot().filter(item => item.phase === 'answering')).toHaveLength(1)
  await expect(store.ask('A', '超额问题')).rejects.toThrow('上限')
  expect(store.getSnapshot()).toHaveLength(20)
  expect(run).toHaveBeenCalledTimes(20)
  finishClose({ kind: 'success', text: '' })
  await admission
  await tick()
  expect(store.getSnapshot()).toHaveLength(20)
  expect(run).toHaveBeenCalledTimes(21)
  await tick()
})

it('关闭先于回答，迟到结果不能重新打开气泡', async () => {
  let answer!: (value: { kind: 'success'; text: string }) => void
  const store = new BubbleStore({
    run: () => new Promise(resolve => { answer = resolve }),
    close: async () => ({ kind: 'success', text: '' }),
  })
  const id = await store.ask('session', '问题')
  await store.close(id)
  answer({ kind: 'success', text: '迟到答案' })
  await new Promise(resolve => setImmediate(resolve))
  expect(store.getSnapshot()).toEqual([])
})

it('关闭失败保留气泡并可重试', async () => {
  const close = vi.fn().mockResolvedValueOnce({ kind: 'error', text: '连接已断开' }).mockResolvedValue({ kind: 'success', text: '' })
  const store = new BubbleStore({ run: () => new Promise(() => {}), close })
  const id = await store.ask('session', '问题')
  await store.close(id)
  expect(store.getSnapshot()[0]?.error).toContain('连接已断开')
  await store.close(id)
  expect(store.getSnapshot()).toEqual([])
})

it('两个请求独立更新，不会覆盖先完成的回答', async () => {
  const completions: Array<(value: { kind: 'success'; text: string }) => void> = []
  const store = new BubbleStore({
    run: () => new Promise(resolve => completions.push(resolve)),
    close: async () => ({ kind: 'success', text: '' }),
  })
  await store.ask('session', 'A')
  await store.ask('session', 'B')
  await Promise.resolve()
  completions[1]?.({ kind: 'success', text: 'B 的回答' })
  completions[0]?.({ kind: 'success', text: 'A 的回答' })
  await new Promise(resolve => setImmediate(resolve))
  expect(store.getSnapshot().map(item => item.answer)).toEqual(['A 的回答', 'B 的回答'])
})

it('同步传输异常显示错误并释放请求额度', async () => {
  const store = new BubbleStore({
    run: () => { throw new Error('连接未就绪') },
    close: async () => ({ kind: 'success', text: '' }),
  })
  for (let index = 0; index < 9; index++) {
    await expect(store.ask('session', `问题 ${index}`)).resolves.toEqual(expect.any(String))
    await new Promise(resolve => setImmediate(resolve))
  }
  expect(store.getSnapshot().every(item => item.phase === 'error' && item.error?.includes('连接未就绪'))).toBe(true)
})

it('只裁剪当前会话的历史气泡，不淘汰其他会话的答案', async () => {
  const store = new BubbleStore({
    run: async () => ({ kind: 'success', text: '回答' }),
    close: async () => ({ kind: 'success', text: '' }),
  })
  await store.ask('A', '保留的回答')
  await new Promise(resolve => setImmediate(resolve))
  for (let index = 0; index < 25; index++) {
    await store.ask('B', `问题 ${index}`)
    expect(store.getSnapshot().filter(item => item.sessionId === 'B').length).toBeLessThanOrEqual(20)
    await new Promise(resolve => setImmediate(resolve))
  }
  expect(store.getSnapshot().filter(item => item.sessionId === 'A')).toHaveLength(1)
  expect(store.getSnapshot().filter(item => item.sessionId === 'B')).toHaveLength(20)
})

it('关闭期间被取消且没有成功结果时，围栏拒绝后本地移除', async () => {
  const store = new BubbleStore({
    run: (_session, _id, _question, signal) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('The operation was aborted.', 'AbortError')), { once: true })
    }),
    close: async () => { throw new SideRequestNotStartedError('子代理会话暂不支持旁问') },
  })
  const id = await store.ask('session', '会被取消')
  await store.close(id)
  await tick()
  expect(store.getSnapshot()).toEqual([])
})

it('关闭期间已经成功的请求，围栏拒绝后仍保留答案', async () => {
  let finish!: (value: { kind: 'success'; text: string }) => void
  const store = new BubbleStore({
    run: () => new Promise(resolve => { finish = resolve }),
    close: async () => { throw new SideRequestNotStartedError('子代理会话暂不支持旁问') },
  })
  const id = await store.ask('session', '会成功')
  const closing = store.close(id)
  finish({ kind: 'success', text: '迟到的回答' })
  await closing
  expect(store.getSnapshot()[0]).toMatchObject({ id, answer: '迟到的回答', closeFailed: true })
})

it('淘汰气泡先确认关闭，清理失败保留答案和重试入口', async () => {
  const close = vi.fn().mockResolvedValue({ kind: 'error', text: '清理仍在等待' })
  const store = new BubbleStore({ run: async () => ({ kind: 'success', text: '需要保留的答案' }), close })
  const first = await store.ask('A', '第一个问题')
  await new Promise(resolve => setImmediate(resolve))
  for (let index = 0; index < 19; index++) {
    await store.ask('A', `后续问题 ${index}`)
    await new Promise(resolve => setImmediate(resolve))
  }
  await expect(store.ask('A', '超额问题')).rejects.toThrow('上限')
  expect(close).toHaveBeenCalledWith('A', first)
  expect(store.getSnapshot().find(item => item.id === first)).toMatchObject({ answer: '需要保留的答案', closeFailed: true })
  close.mockResolvedValue({ kind: 'success', text: '' })
  await store.close(first)
  expect(store.getSnapshot().find(item => item.id === first)).toBeUndefined()
})

/** 局域网明文 HTTP 等非安全上下文不暴露 crypto.randomUUID，仅保留 getRandomValues。 */
function stubInsecureCrypto() {
  const getRandomValues = vi.fn((array: Uint8Array) => webcrypto.getRandomValues(array))
  vi.stubGlobal('crypto', { getRandomValues })
  return getRandomValues
}

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

it('局域网 HTTP 非安全上下文缺少 randomUUID 时旁问仍能启动', async () => {
  const getRandomValues = stubInsecureCrypto()
  const run = vi.fn().mockResolvedValue({ kind: 'success', text: '回答' })
  const store = new BubbleStore({ run, close: async () => ({ kind: 'success', text: '' }) })
  const id = await store.ask('session', '问题')
  expect(id).toMatch(UUID_V4)
  expect(getRandomValues).toHaveBeenCalledTimes(1)
  expect(run).toHaveBeenCalledWith('session', id, '问题', expect.any(AbortSignal), undefined, { threadId: id })
  await tick()
  expect(store.getSnapshot()).toMatchObject([{ id, answer: '回答', nativeThread: true }])
})

it('非安全上下文生成的 id 互不重复且能通过服务端 parseRequest', async () => {
  stubInsecureCrypto()
  const store = new BubbleStore({ run: async () => ({ kind: 'success', text: '' }), close: async () => ({ kind: 'success', text: '' }) })
  const ids: string[] = []
  for (let index = 0; index < 20; index++) {
    const id = await store.ask('session', `问题 ${index}`)
    ids.push(id)
    expect(parseRequest(JSON.stringify({ id, threadId: id, question: `问题 ${index}`, locale: 'zh' }))).toMatchObject({ id, threadId: id })
    await tick()
  }
  expect(new Set(ids).size).toBe(20)
})

it('安全上下文下旁问 id 仍是合法 UUID v4 格式', async () => {
  const store = new BubbleStore({ run: async () => ({ kind: 'success', text: '' }), close: async () => ({ kind: 'success', text: '' }) })
  const id = await store.ask('session', '问题')
  expect(id).toMatch(UUID_V4)
})

/** 只控制每轮传输何时返回，测试通过公开 API 观察整个气泡生命周期。 */
function manualTransport() {
  const requests: Array<{
    session: string; id: string; question: string; signal: AbortSignal; reference?: string; thread?: Parameters<SideTransport['run']>[5]
    resolve: (value: SideResult) => void; reject: (error: unknown) => void
  }> = []
  const run: SideTransport['run'] = (session, id, question, signal, reference, thread) => new Promise((resolve, reject) => {
    requests.push({ session, id, question, signal, reference, thread, resolve, reject })
  })
  const close = vi.fn<SideTransport['close']>().mockResolvedValue({ kind: 'success', text: '' })
  return { run, close, requests }
}

const success = (text: string): SideResult => ({ kind: 'success', text })

it('三轮共用原生线程和原始引用，逐轮换请求 id，不重传历史也不裁窗口原文', async () => {
  const transport = manualTransport()
  const store = new BubbleStore(transport)
  const reference = '  原始引用\n```code```\n'
  const first = { question: '  先问这段？\n', answer: '开头\n' + '全文'.repeat(MAX_HISTORY_LENGTH) + '\n结尾' }
  const second = { question: '第二问', answer: '第二答' }
  const id = await store.ask('main', first.question, reference)
  const [initial] = transport.requests
  expect(initial).toMatchObject({ id, session: 'main', question: first.question, reference })
  expect(initial?.thread).toEqual({ threadId: id })
  initial!.resolve(success(first.answer))
  await tick()

  await expect(store.followUp(id, second.question)).resolves.toBe(id)
  const follow = transport.requests[1]!
  expect(follow).toMatchObject({ session: 'main', question: second.question, reference })
  expect(follow.thread).toEqual({ threadId: id, resume: true })
  expect(store.getSnapshot()).toMatchObject([{ id, reference, question: second.question, answer: '', phase: 'answering', history: [first] }])
  follow.resolve(success(second.answer))
  await tick()
  expect(store.getSnapshot()).toMatchObject([{ id, ...second, phase: 'done', history: [first], nativeThread: true }])

  await store.followUp(id, '第三问')
  const third = transport.requests[2]!
  expect(third.reference).toBe(reference)
  expect(third.thread).toEqual({ threadId: id, resume: true })
  expect(transport.requests.every(request => UUID_V4.test(request.id))).toBe(true)
  expect(new Set(transport.requests.map(request => request.id)).size).toBe(3)
  expect(store.getSnapshot()).toMatchObject([{ id, history: [first, second] }])
  expect(transport.close.mock.calls).toEqual([['main', id], ['main', follow.id]])
})

it('同会话两窗与另一会话并行追问，同题、乱序返回也各自续接自己的 threadId', async () => {
  const transport = manualTransport()
  const store = new BubbleStore(transport)
  const sessions = ['A', 'A', 'B']
  const ids = await Promise.all(sessions.map((session, i) => store.ask(session, '相同问题', `引用${i}`)))
  expect(new Set(ids).size).toBe(3)
  expect(transport.requests.map(request => request.thread)).toEqual(ids.map(threadId => ({ threadId })))
  for (const i of [2, 0, 1]) transport.requests[i]!.resolve(success(`初答${i}`))
  await tick()
  await Promise.all(ids.map(id => store.followUp(id, '相同追问')))
  const next = transport.requests.slice(3)
  for (const [i, request] of next.entries()) {
    expect(request).toMatchObject({ session: sessions[i], question: '相同追问', reference: `引用${i}` })
    expect(request.thread).toEqual({ threadId: ids[i], resume: true })
  }
  expect(new Set(transport.requests.map(request => request.id)).size).toBe(6)
  for (const i of [1, 2, 0]) next[i]!.resolve(success(`续答${i}`))
  await tick()
  expect(store.getSnapshot().map(({ id, sessionId, answer, history }) => ({ id, sessionId, answer, history }))).toEqual(
    ids.map((id, i) => ({ id, sessionId: sessions[i], answer: `续答${i}`, history: [{ question: '相同问题', answer: `初答${i}` }] })),
  )
})

it.each(['result', 'reject', 'not-started'] as const)('追问失败（%s）仍显示以前的成功问答，再次提交仍续接同一线程', async mode => {
  const transport = manualTransport()
  const store = new BubbleStore(transport)
  const first = { question: '原题', answer: '原回答' }
  const id = await store.ask('session', first.question)
  transport.requests[0]!.resolve(success(first.answer))
  await tick()
  await store.followUp(id, '失败轮问题')
  const failed = transport.requests[1]!
  if (mode === 'result') failed.resolve({ kind: 'error', text: '没有完成' })
  else failed.reject(mode === 'not-started' ? new SideRequestNotStartedError('没有完成') : new Error('没有完成'))
  await tick()
  expect(store.getSnapshot()).toMatchObject([{ id, question: '失败轮问题', phase: 'error', error: '没有完成', answer: '', history: [first], nativeThread: true }])
  await store.followUp(id, '用成功的回答再问')
  expect(transport.close.mock.calls).toEqual(mode === 'not-started' ? [['session', id]] : [['session', id], ['session', failed.id]])
  expect(transport.requests[2]!.id).not.toBe(failed.id)
  expect(failed.thread).toEqual({ threadId: id, resume: true })
  expect(transport.requests[2]!.thread).toEqual({ threadId: id, resume: true })
  transport.requests[2]!.resolve(success('新回答'))
  await tick()
  expect(store.getSnapshot()).toMatchObject([{ id, answer: '新回答', phase: 'done', history: [first] }])
  expect(store.getSnapshot()[0]?.error).toBeUndefined()
})

it('首轮失败后用原 threadId 重试，仍可创建子会话、不伪造历史', async () => {
  const transport = manualTransport()
  const store = new BubbleStore(transport)
  const id = await store.ask('session', '无结果', '引用')
  transport.requests[0]!.resolve({ kind: 'error', text: '请求失败' })
  await tick()
  expect(store.getSnapshot()[0]).not.toHaveProperty('nativeThread')
  await store.followUp(id, '再试')
  const retry = transport.requests[1]!
  expect(retry.id).not.toBe(id)
  expect(retry).toMatchObject({ question: '再试', reference: '引用' })
  expect(retry.thread).toEqual({ threadId: id })
  retry.resolve(success('重试成功'))
  await tick()
  await store.followUp(id, '成功后再问')
  expect(transport.requests[2]!.thread).toEqual({ threadId: id, resume: true })
})

it('拒绝空白、超长、失效 id 和未等上一轮答复的双提交：均不改变已有窗或重复发包', async () => {
  const transport = manualTransport()
  const store = new BubbleStore(transport)
  const id = await store.ask('A', '问题')
  transport.requests[0]!.resolve(success('答案'))
  await tick()
  const completed = store.getSnapshot()
  await expect(store.followUp(id, ' \n ')).rejects.toThrow(translate()('error.empty'))
  await expect(store.followUp(id, 'x'.repeat(MAX_QUESTION_LENGTH + 1))).rejects.toThrow(translate()('error.length'))
  await expect(store.followUp('missing', '追问')).rejects.toThrow(translate()('error.duplicate'))
  expect(store.getSnapshot()).toBe(completed)

  const first = store.followUp(id, '有效追问')
  expect(store.getSnapshot()).toBe(completed) // 正在确认旧轮收尾，仍显示完整旧答。
  await expect(store.followUp(id, '双提交')).rejects.toThrow(translate()('error.duplicate'))
  await first
  expect(store.getSnapshot()[0]?.phase).toBe('answering')
  expect(transport.requests.map(request => request.question)).toEqual(['问题', '有效追问'])
})

it('追问关闭只中止新轮，连续关闭只发一次；确认关闭后迟到回答不重建旧窗', async () => {
  const transport = manualTransport()
  const store = new BubbleStore(transport)
  const id = await store.ask('session', '首问')
  const initial = transport.requests[0]!
  initial.resolve(success('初答'))
  await tick()
  await store.followUp(id, '追问')
  const current = transport.requests[1]!
  let acknowledge!: (result: SideResult) => void
  transport.close.mockImplementationOnce(() => new Promise(resolve => { acknowledge = resolve }))
  const closing = store.close(id)
  expect(store.close(id)).toBe(closing)
  expect(initial.signal.aborted).toBe(false)
  expect(current.signal.aborted).toBe(true)
  await expect(store.followUp(id, '关窗中')).rejects.toThrow(translate()('error.duplicate'))
  expect(transport.close.mock.calls).toEqual([['session', id], ['session', current.id]])
  acknowledge(success(''))
  await closing
  const closed = store.getSnapshot()
  current.resolve(success('迟到答复'))
  await tick()
  expect(store.getSnapshot()).toBe(closed)
  expect(closed).toEqual([])
  await expect(store.followUp(id, '已关闭')).rejects.toThrow(translate()('error.duplicate'))
})

it('追问关闭失败后保留旧问答、迟到的新答复和关闭重试；不可继续发起新轮', async () => {
  const transport = manualTransport()
  const store = new BubbleStore(transport)
  const id = await store.ask('session', '原题')
  transport.requests[0]!.resolve(success('原答案'))
  await tick()
  await store.followUp(id, '本轮')
  const follow = transport.requests[1]!
  transport.close.mockRejectedValueOnce(new Error('关闭断开'))
  await store.close(id)
  await expect(store.followUp(id, '未清理')).rejects.toThrow(translate()('error.duplicate'))
  follow.resolve(success('晚到的答案'))
  await tick()
  expect(store.getSnapshot()).toMatchObject([{
    id, question: '本轮', answer: '晚到的答案', phase: 'error', closeFailed: true, error: '关闭断开', history: [{ question: '原题', answer: '原答案' }],
  }])
  await store.close(id)
  expect(transport.close.mock.calls).toEqual([['session', id], ['session', follow.id], ['session', follow.id]])
  expect(store.getSnapshot()).toEqual([])
})

it.each([
  ['close', '迟到返回'], ['close', '本地轮询已取消'], ['stop', '迟到返回'], ['stop', '本地轮询已取消'],
] as const)('首问和追问跨会话共享八路：%s 未确认不虚释额度（%s）', async (action, mode) => {
  const transport = manualTransport()
  const store = new BubbleStore(transport)
  const ready = await Promise.all(['A', 'B', 'C'].map(session => store.ask(session, '已完成的问题')))
  for (const request of transport.requests) request.resolve(success('保留的回答'))
  await tick()
  await Promise.all([store.followUp(ready[0]!, 'A 追问'), store.followUp(ready[1]!, 'B 追问')])
  const pending = transport.requests[3]!
  for (let i = 0; i < 6; i++) await store.ask('D', `其他问 ${i}`)
  const full = store.getSnapshot()
  await expect(store.followUp(ready[2]!, '第九路')).rejects.toThrow(translate()('error.capacity'))
  await expect(store.ask('E', '第九路')).rejects.toThrow(translate()('error.capacity'))
  expect(store.getSnapshot()).toBe(full)
  expect(transport.requests).toHaveLength(11)

  if (mode === '本地轮询已取消') pending.signal.addEventListener('abort', () => pending.reject(new Error('轮询已取消')), { once: true })
  transport.close.mockResolvedValueOnce({ kind: 'error', text: '未确认关闭' })
  await store[action](ready[0]!)
  await expect(store.followUp(ready[2]!, '仍是第九路')).rejects.toThrow(translate()('error.capacity'))
  await store[action](ready[0]!) // 已确认清理，恰好释放一份额度。
  await store.followUp(ready[2]!, '占用释放的额度')
  pending.resolve(success('过时的结果'))
  await tick()
  await expect(store.ask('E', '不能多释放')).rejects.toThrow(translate()('error.capacity'))
  transport.requests[4]!.resolve(success('B 的回答'))
  await tick()
  await expect(store.ask('E', '已空出一席')).resolves.toEqual(expect.any(String))
  expect(transport.requests).toHaveLength(13)
})

it('构造只接受已完成快照且绝不重放；关闭恢复窗在本地，续问和卸载只使用新轮 id', async () => {
  const full: Bubble = { id: 'restored-A', sessionId: 'A', question: '第二题', answer: '第二答', phase: 'done', reference: '原始引用', history: [{ question: '第一题', answer: '第一答' }] }
  const transport = manualTransport()
  const store = new BubbleStore(transport, undefined, [
    full, { ...full, id: 'restored-B', sessionId: 'B' }, { ...full, id: 'pending', phase: 'answering' },
    { ...full, id: 'failed', phase: 'error' }, { ...full, id: 'closing', phase: 'closing' },
  ])
  expect(store.getSnapshot().map(item => item.id)).toEqual(['restored-A', 'restored-B'])
  await store.close('restored-B')
  expect(transport.requests).toEqual([])
  expect(transport.close).not.toHaveBeenCalled()
  await store.followUp('restored-A', '刷新后追问')
  const current = transport.requests[0]!
  expect(current.id).not.toBe('restored-A')
  expect(current).toMatchObject({ session: 'A', reference: '原始引用' })
  expect(current.thread).toEqual({ threadId: full.id, history: boundHistory([...full.history!, { question: full.question, answer: full.answer }]) })
  await store.dispose()
  expect(transport.close.mock.calls).toEqual([['A', current.id]])
  await expect(store.followUp('restored-A', '卸载后')).rejects.toThrow(translate()('error.stopped'))
  current.resolve(success('过时'))
  await tick()
  expect(store.getSnapshot()).toEqual([])
})

it.each(['turns', 'length'] as const)('显示上限（%s）只阻止下一轮准入，不损失本窗任何已完成文本', async mode => {
  const history: SideTurn[] = mode === 'turns' ? Array.from({ length: MAX_THREAD_TURNS - 2 }, (_, i) => ({ question: `问${i}`, answer: `答${i}` })) : []
  const initial: Bubble = { id: 'full-thread', sessionId: 'session', phase: 'done', question: '问', answer: mode === 'length' ? 'x'.repeat(999_997) : '当前答', history }
  const transport = manualTransport()
  const store = new BubbleStore(transport, undefined, [initial])
  await store.followUp(initial.id, '最后准入')
  transport.requests[0]!.resolve(success('最后的完整答案'))
  await tick()
  const displayed = store.getSnapshot()
  expect(displayed).toMatchObject([{ id: initial.id, phase: 'done', question: '最后准入', answer: '最后的完整答案', history: [...history, { question: initial.question, answer: initial.answer }] }])
  await expect(store.followUp(initial.id, '超过显示上限')).rejects.toThrow(translate()('error.threadCapacity'))
  expect(store.getSnapshot()).toBe(displayed)
  expect(transport.requests).toHaveLength(1)
})

/** 两个已完成问答，第三轮等待；stop 成功应回到第二答，而不是清掉整个窗。 */
async function pendingThirdTurn() {
  const first = { question: '第一题', answer: '第一答' }
  const second = { question: '第二题', answer: '**第二答原文**' }
  const initial: Bubble = { id: 'keep-this-thread', sessionId: 'A', history: [first], ...second, reference: '引用', phase: 'done', nativeThread: true }
  const transport = manualTransport()
  const store = new BubbleStore(transport, undefined, [initial])
  await store.followUp(initial.id, '要停止的第三题')
  return { store, transport, id: initial.id, follow: transport.requests[0]!, initial, turns: [first, second] }
}

it.each(['确认前', '确认后又开启新轮'] as const)('停止追问只取消本轮；成功恢复完整旧问答，丢弃%s的迟到答案', async timing => {
  const { store, transport, id, follow, initial, turns } = await pendingThirdTurn()
  let acknowledge!: (value: SideResult) => void
  transport.close.mockImplementationOnce(() => new Promise(resolve => { acknowledge = resolve }))
  const stopping = store.stop(id)
  expect(store.stop(id)).toBe(stopping)
  expect(follow.signal.aborted).toBe(true)
  expect(follow.id).not.toBe(id)
  expect(follow.thread).toEqual({ threadId: id, resume: true })
  expect(store.getSnapshot()).toMatchObject([{ id, phase: 'closing', stopping: true, history: turns }])
  await expect(store.followUp(id, '还在停止')).rejects.toThrow(translate()('error.duplicate'))
  if (timing === '确认前') {
    follow.resolve(success('不要的迟到答案'))
    await tick()
    expect(store.getSnapshot()[0]).toMatchObject({ phase: 'closing', answer: '', history: turns })
  }
  acknowledge(success(''))
  await stopping
  expect(transport.close.mock.calls).toEqual([['A', follow.id]])
  expect(store.getSnapshot()).toMatchObject([initial])
  expect(store.getSnapshot()[0]?.stopping).toBeFalsy()
  await store.stop(id) // 过时的“停止”按钮不能关掉已恢复的窗。
  expect(transport.requests).toHaveLength(1)
  await store.followUp(id, '继续沿用原答案')
  const next = transport.requests[1]!
  expect(next.id).not.toBe(follow.id)
  expect(next.thread).toEqual({ threadId: id, resume: true })
  const answering = store.getSnapshot()
  if (timing === '确认后又开启新轮') {
    follow.resolve(success('不要的迟到答案'))
    await tick()
    expect(store.getSnapshot()).toBe(answering)
  }
  next.resolve(success('新答案'))
  await tick()
  expect(store.getSnapshot()).toMatchObject([{ id, question: '继续沿用原答案', answer: '新答案', history: turns }])
})

it('停止清理失败保留原意；重试停止后回退，不把这轮迟到答案作为可恢复内容', async () => {
  const { store, transport, id, follow, initial, turns } = await pendingThirdTurn()
  transport.close.mockResolvedValueOnce({ kind: 'error', text: '清理失败' })
  await store.stop(id)
  const failed = store.getSnapshot()
  expect(failed).toMatchObject([{ id, phase: 'error', stopping: true, closeFailed: true, error: '清理失败', history: turns, answer: '' }])
  follow.resolve(success('清理失败后才到的答案'))
  await tick()
  expect(store.getSnapshot()).toBe(failed)
  await store.stop(id)
  expect(store.getSnapshot()).toMatchObject([initial])
  expect(store.getSnapshot()[0]?.closeFailed).toBeFalsy()
  await store.close(id) // 回退后是纯文本快照，无需再清理旧请求。
  expect(store.getSnapshot()).toEqual([])
  expect(transport.close.mock.calls).toEqual([['A', follow.id], ['A', follow.id]])
})

it.each(['关闭先遭围栏', '本地先取消', '确认未启动'] as const)('停止遇到所有权围栏：%s，确认无待处理结果才恢复旧答', async order => {
  const { store, transport, id, follow, initial, turns } = await pendingThirdTurn()
  const fence = new SideRequestNotStartedError('被所有权围栏拒绝')
  let rejectClose!: (error: Error) => void
  transport.close.mockImplementationOnce(() => new Promise((_resolve, reject) => { rejectClose = reject }))
  const stopping = store.stop(id)
  await Promise.resolve()
  if (order === '本地先取消') {
    follow.reject(new Error('本地轮询已取消'))
    await tick()
    expect(store.getSnapshot()).toMatchObject([{ phase: 'closing', stopping: true, history: turns }])
    rejectClose(fence)
    await stopping
  } else {
    rejectClose(fence)
    await stopping
    expect(store.getSnapshot()).toMatchObject([{ phase: 'error', stopping: true, closeFailed: true, history: turns }])
    follow.reject(order === '确认未启动' ? fence : new Error('本地轮询已取消'))
    await tick()
  }
  expect(store.getSnapshot()).toMatchObject([initial])
  expect(transport.close).toHaveBeenCalledTimes(1)
})

it.each(['close', 'dispose'] as const)('%s 可以接管未决的停止请求：只清理一次，不复活旧窗', async action => {
  const { store, transport, id, follow } = await pendingThirdTurn()
  let acknowledge!: (value: SideResult) => void
  transport.close.mockImplementationOnce(() => new Promise(resolve => { acknowledge = resolve }))
  const stopping = store.stop(id)
  const deleting = action === 'close' ? store.close(id) : store.dispose()
  expect(store.getSnapshot()[0]?.stopping).toBeFalsy()
  await Promise.resolve()
  acknowledge(success(''))
  await Promise.all([stopping, deleting])
  follow.resolve(success('已停止'))
  await tick()
  expect(store.getSnapshot()).toEqual([])
  expect(transport.close.mock.calls).toEqual([['A', follow.id]])
})

it('首轮无历史，停止仍关闭窗口；旧轮收尾时撤销准入则保留旧答，不启动追问', async () => {
  const transport = manualTransport()
  const store = new BubbleStore(transport)
  const id = await store.ask('session', '首问')
  await store.stop(id)
  expect(transport.close.mock.calls).toEqual([['session', id]])
  expect(store.getSnapshot()).toEqual([])

  const keep = await store.ask('session', '保留的问题')
  transport.requests[1]!.resolve(success('保留的答案'))
  await tick()
  const launching = store.followUp(keep, '刚点击就停止')
  const stopping = store.stop(keep)
  await expect(launching).rejects.toThrow(translate()('error.cancelled'))
  await stopping
  expect(store.getSnapshot()).toMatchObject([{ id: keep, phase: 'done', question: '保留的问题', answer: '保留的答案' }])
  expect(transport.requests).toHaveLength(2)
  expect(transport.close.mock.calls).toEqual([['session', id], ['session', keep]])
})

it.each(['已取得回答', '旧任务结果未知'] as const)('%s：宿主不确认旧轮清理就保留原题答和身份，不运行新问题；用户重试仍清理同一旧 id', async outcome => {
  const transport = manualTransport()
  const store = new BubbleStore(transport)
  const id = await store.ask('A', '原始问题')
  if (outcome === '已取得回答') transport.requests[0]!.resolve(success('原答案'))
  else transport.requests[0]!.reject(new Error('取回结果时断线，宿主可能仍在运行'))
  await tick()
  const previous = store.getSnapshot()
  transport.close.mockResolvedValueOnce({ kind: 'error', text: '宿主清理失败' })
  await expect(store.followUp(id, '不应发送')).rejects.toThrow('宿主清理失败')
  expect(store.getSnapshot()).toBe(previous)
  expect(transport.requests.map(r => r.question)).toEqual(['原始问题'])
  transport.close.mockRejectedValueOnce(new SideRequestNotStartedError('关闭命令被围栏拒绝'))
  await expect(store.followUp(id, '仍不应发送')).rejects.toThrow('关闭命令被围栏拒绝')
  expect(store.getSnapshot()).toBe(previous)
  await store.followUp(id, '确认后手动重试')
  expect(transport.close.mock.calls).toEqual([['A', id], ['A', id], ['A', id]])
  expect(transport.requests.map(r => r.question)).toEqual(['原始问题', '确认后手动重试'])
  expect(transport.requests[1]!.thread).toEqual(outcome === '已取得回答' ? { threadId: id, resume: true } : { threadId: id })
})

it('真实 SideJobs 已返回成功但其子句柄释放失败：原任务仍计入宿主配额，确认释放之前不会启动第二个子任务', async () => {
  const dispose = vi.fn<() => Promise<void>>()
    .mockRejectedValueOnce(new Error('初次清理失败')).mockRejectedValueOnce(new Error('仍然失败')).mockResolvedValue(undefined)
  const start = vi.fn(async () => ({ result: Promise.resolve({ stopReason: 'completed', output: [{ type: 'text', text: '宿主回答' }] }), dispose }))
  const jobs = new SideJobs(start, 0, { onError: vi.fn() })
  const store = new BubbleStore({
    run: (session, id, question, signal) => jobs.ask(session, id, question, signal),
    close: (session, id) => jobs.close(session, id),
  })
  try {
    const id = await store.ask('A', '首问')
    await tick()
    expect(store.getSnapshot()).toMatchObject([{ phase: 'done', answer: '宿主回答' }])
    expect(jobs.size).toBe(1)
    await expect(store.followUp(id, '不应启动')).rejects.toThrow()
    expect(start).toHaveBeenCalledTimes(1)
    expect(jobs.size).toBe(1)
    await store.followUp(id, '释放后手动继续')
    await tick()
    expect(start).toHaveBeenCalledTimes(2)
    expect(jobs.size).toBe(0)
  } finally { await store.dispose(); await jobs.dispose() }
})

it('旧轮收尾挂起：每次准入最多等五秒、复用未决确认；迟到后不自动重提、也不再关闭已释放的 id', async () => {
  const transport = manualTransport()
  const store = new BubbleStore(transport)
  const id = await store.ask('A', '原题')
  transport.requests[0]!.resolve(success('保留旧答'))
  await tick()
  const previous = store.getSnapshot()
  let finish!: (result: SideResult) => void
  transport.close.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  vi.useFakeTimers()
  for (const question of ['挂起的提问', '重试仍挂起']) {
    const rejected = expect(store.followUp(id, question)).rejects.toThrow(translate()('error.followUpCleanup', { detail: '' }).trim())
    await vi.advanceTimersByTimeAsync(5_000)
    await rejected
    expect(store.getSnapshot()).toBe(previous)
    expect(transport.requests).toHaveLength(1)
  }
  finish(success(''))
  await vi.advanceTimersByTimeAsync(0)
  expect(transport.requests).toHaveLength(1)
  await store.followUp(id, '释放后手动重提')
  expect(transport.close.mock.calls).toEqual([['A', id]])
  expect(transport.requests.map(r => r.question)).toEqual(['原题', '释放后手动重提'])
  expect(vi.getTimerCount()).toBe(0)
})

it.each(['close', 'dispose'] as const)('未接收追问时 %s 接管同一清理 RPC，确认后不复活新轮', async action => {
  const transport = manualTransport()
  const store = new BubbleStore(transport)
  const id = await store.ask('A', '原题')
  transport.requests[0]!.resolve(success('原答'))
  await tick()
  let finish!: (result: SideResult) => void
  transport.close.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  const rejected = expect(store.followUp(id, '尚未接收')).rejects.toThrow(translate()(action === 'dispose' ? 'error.stopped' : 'error.cancelled'))
  const close = action === 'dispose' ? store.dispose() : store.close(id)
  await Promise.resolve()
  expect(store.getSnapshot()).toMatchObject([{ id, phase: 'closing', question: '原题', answer: '原答' }])
  finish(success(''))
  await Promise.all([rejected, close])
  expect(transport.close.mock.calls).toEqual([['A', id]])
  expect(transport.requests).toHaveLength(1)
  expect(store.getSnapshot()).toEqual([])
})

it('旧轮已清理时重新检查八路配额，满额不接收且保留显示的上一轮', async () => {
  const transport = manualTransport()
  const store = new BubbleStore(transport)
  const id = await store.ask('A', '原问题')
  transport.requests[0]!.resolve(success('原回答'))
  await tick()
  const original = store.getSnapshot()[0]!
  let finish!: (result: SideResult) => void
  transport.close.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  const rejected = expect(store.followUp(id, '等待确认')).rejects.toThrow(translate()('error.capacity'))
  for (let i = 0; i < 8; i++) await store.ask('B', `占位${i}`)
  finish(success(''))
  await rejected
  expect(store.getSnapshot()[0]).toBe(original)
  expect(transport.requests).toHaveLength(9)
  transport.requests[1]!.resolve(success('释放额度'))
  await tick()
  await store.followUp(id, '现在重试')
  expect(transport.close.mock.calls).toEqual([['A', id]])
  expect(transport.requests.at(-1)?.question).toBe('现在重试')
})

it('每窗内存草稿不发布快照，空串与未填写区分；停止保留，关窗/卸载释放，迟到写入无效', async () => {
  const { store, transport, id } = await pendingThirdTurn()
  const another = await store.ask('B', '另一个窗')
  const listener = vi.fn()
  store.subscribe(listener)
  const before = store.getSnapshot()
  store.setDraft(id, '未发的草稿')
  store.setDraft(another, '')
  store.setDraft('missing', '不存在')
  expect([store.getDraft(id), store.getDraft(another), store.getDraft('missing')]).toEqual(['未发的草稿', '', undefined])
  store.setDraft(another, undefined)
  expect(store.getDraft(another)).toBeUndefined()
  expect(listener).not.toHaveBeenCalled()
  expect(store.getSnapshot()).toBe(before)
  expect(JSON.stringify(before)).not.toContain('未发的草稿')
  await store.stop(id)
  expect(store.getDraft(id)).toBe('未发的草稿')
  await store.close(id)
  store.setDraft(id, '迟到的写入')
  expect(store.getDraft(id)).toBeUndefined()
  store.setDraft(another, '卸载不保留')
  transport.close.mockRejectedValueOnce(new Error('卸载时清理失败'))
  await store.dispose()
  store.setDraft(another, '卸载后的写入')
  expect(store.getDraft(another)).toBeUndefined()
})

it('lastAnsweredAt 只随留在窗内的新答案更新，准入、追问失败、停止回退及编辑不刷新', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(1000)
  const transport = manualTransport()
  const store = new BubbleStore(transport)
  const id = await store.ask('A', '第一问')
  transport.requests[0]!.resolve(success('第一答'))
  await tick()
  expect(store.getSnapshot()[0]?.lastAnsweredAt).toBe(1000)
  vi.setSystemTime(2000)
  await store.followUp(id, '失败的追问')
  expect(store.getSnapshot()[0]?.lastAnsweredAt).toBe(1000)
  transport.requests[1]!.resolve({ kind: 'error', text: '失败了' })
  await tick()
  expect(store.getSnapshot()[0]?.lastAnsweredAt).toBe(1000)
  await store.followUp(id, '要停止的追问')
  await store.stop(id)
  transport.requests[2]!.resolve(success('丢弃的迟到答复'))
  store.setDraft(id, '正在编辑')
  await tick()
  expect(store.getSnapshot()[0]).toMatchObject({ lastAnsweredAt: 1000, question: '第一问', answer: '第一答' })
  await store.followUp(id, '最后一问')
  vi.setSystemTime(3000)
  transport.requests[3]!.resolve(success('新答'))
  await tick()
  expect(store.getSnapshot()[0]?.lastAnsweredAt).toBe(3000)
})
