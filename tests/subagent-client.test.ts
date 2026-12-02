import React from 'react'
import { Context, Service } from '@deepseek-ai/cordis'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { runInThisContext } from 'node:vm'
import { afterEach, expect, it, vi } from 'vitest'
import * as clientPlugin from '../src/client/index'
import type { BubbleStore } from '../src/client/bubbles'
import { loadCompletedBubbles, saveCompletedBubbles } from '../src/client/bubble-cache'
import { BTW_SHORTCUT_ID, createShortcutTargets, registerBtwShortcut, type ShortcutRegistry } from '../src/client/shortcut'
import { translate } from '../src/locales'
import { hostLocaleRuntime } from './host-client-fixtures'

const tick = () => new Promise<void>(resolve => setImmediate(resolve))
afterEach(() => vi.unstubAllGlobals())

type SessionHint = { sessionId: string; subagent?: object | null; removed?: boolean }
type DockProps = { session: SessionHint; t: ReturnType<typeof translate>; useAccess(action: string): boolean }
type Dock = (props: DockProps) => React.ReactElement<{ children: React.ReactNode }>

/** 只替换传输响应；使用真实 Cordis、客户端入口和气泡状态。 */
async function setup(sessionStorage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {
  const ctx = new Context()
  const execute = vi.fn(async (_session: string, _line: string, _attachments: unknown[], _signal?: AbortSignal): Promise<unknown> => ({ ok: true, value: { result: { kind: 'success', text: '回答' } } }))
  const commands = {
    candidates: vi.fn(async (_session?: unknown) => [{ name: 'btw' }, { name: 'compact' }]),
    dispatch: vi.fn((_pick: unknown): unknown => 'host'),
    matchSpace: vi.fn((_session: unknown, _token: string): unknown => undefined),
    matchEnter: vi.fn(async (_session: unknown, _line: string, _signal: AbortSignal, _envelope: object): Promise<unknown> => undefined),
    execute: vi.fn(async (_session: unknown, _line: string): Promise<unknown> => ({ kind: 'success' })),
  }
  const addresses = new Set<string>()
  const rows: Record<string, { origin?: 'subagent'; parentId?: string }> = {}
  let dock!: Dock
  let implementation = clientPlugin
  const fallback = createRequire(import.meta.url)
  const safeRequire = ((id: string) => id === '@deepseek-ai/dsh-client-ui-primitives' ? { Modal: () => null, Button: () => null } : fallback(id)) as typeof fallback
  const loader = { load: (entry: { factory: (require: typeof fallback) => typeof clientPlugin }) => {
    implementation = entry.factory(safeRequire)
  } }
  vi.stubGlobal('window', { sessionStorage, localStorage: { getItem: () => null, setItem: () => {} }, __ModuleLoader__: loader })
  vi.stubGlobal('document', {
    createElement: () => ({ dataset: {}, remove: () => {} }),
    head: { append: () => {} },
  })
  ctx.provide('sessions', {
    scope: () => ctx,
    binding: (sessionId: string) => ({ sessionId }),
    subagentAddress: (id: string) => addresses.has(id) ? { childSessionId: id } : undefined,
    list: { getSnapshot: () => ({ byId: rows }) },
  })
  const append = vi.fn(() => 'applied'), focus = vi.fn()
  ctx.provide('conversation', { input: {
    for: () => ({ state: { getSnapshot: () => ({ phase: 'plain', draft: 'already editing' }) }, focus }),
    requestDraftInitialization: append,
  } })
  ctx.provide('commandUi', commands)
  const navigation = { key: undefined as string | undefined, activePanelId: null as string | null }
  const releaseShortcut = vi.fn()
  const registerShortcut = vi.fn<ShortcutRegistry['register']>(() => releaseShortcut)
  ctx.provide('shortcuts', { register: registerShortcut })
  ctx.provide('layout', { panelInfo: { getSnapshot: () => ({ activePanelId: navigation.activePanelId }) } })
  ctx.provide('uiSession', { adapter: { current: { getSnapshot: () => ({ key: navigation.key }) } } })
  const commandViews = new Map<string, () => unknown>()
  ctx.provide('slots', {
    inject: (_name: string, register: () => void) => { register(); return () => {} },
    register: (spec: { name: string; key?: string }, component: unknown) => {
      if (spec.name === 'conversation.input.dock') dock = component as Dock
      if (spec.name === 'conversation.chat.commandview' && spec.key) {
        commandViews.set(spec.key, component as () => unknown)
      }
      return () => {}
    },
  })
  const LocaleRuntime = hostLocaleRuntime()
  ctx.provide('locale', new LocaleRuntime(ctx))
  ctx.provide('remote.commands', { execute })
  class Remote extends Service {
    constructor() { super(ctx, 'remote') }
    get commands() { return { execute } }
  }
  new Remote()
  try {
    if (process.env.DSH_BTW_BUNDLE === '1') runInThisContext(readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8'))
    await ctx.plugin(implementation).await()
  } catch (error) {
    await ctx.fiber.dispose()
    throw error
  }
  const children = (session: SessionHint, access = false) => React.Children.toArray(dock({
    session, t: translate(), useAccess: action => access && action === 'commands/execute',
  }).props.children).filter((node): node is React.ReactElement<{
    store: BubbleStore; onInsert?: (answer: string) => void; registerShortcutOpen?: (sessionId: string, open: () => void) => () => void
  }> => React.isValidElement(node))
  const bubbleDock = (session: SessionHint) => children(session).find(node => typeof node.type === 'function' && node.type.name === 'BubbleDock')!.props
  const store = () => bubbleDock({ sessionId: 'main', subagent: null }).store
  return { ctx, commands, execute, addresses, rows, children, store, commandViews, bubbleDock, append, focus, navigation, registerShortcut, releaseShortcut }
}

it('注册宿主 BTW 快捷键，只打开当前可操作的主会话输入，导航或卸载后旧目标失效', async () => {
  const h = await setup()
  try {
    const cmd = h.registerShortcut.mock.calls[0]?.[0]
    expect(cmd).toMatchObject({ id: BTW_SHORTCUT_ID, defaults: { 'web:macos': { code: 'KeyY', modifiers: ['primary', 'alt'] } } })
    const page = { region: 'page', modal: null } as const
    const opener = (session: SessionHint, access: boolean) => h.children(session, access)[0]?.props.registerShortcutOpen
    expect(opener({ sessionId: 'readonly' }, false)).toBeUndefined()
    expect(opener({ sessionId: 'removed', removed: true }, true)).toBeUndefined()
    expect(opener({ sessionId: 'child', subagent: {} }, true)).toBeUndefined()
    const openA = vi.fn(), openB = vi.fn()
    const offA = opener({ sessionId: 'A' }, true)!('A', openA)
    const offB = opener({ sessionId: 'B' }, true)!('B', openB)
    expect(cmd!.resolve(page).status).toBe('pass')
    h.navigation.key = 'A'
    expect(cmd!.resolve({ region: 'editable', modal: 'settings' }).status).toBe('pass')
    expect(cmd!.resolve({ region: 'terminal', modal: null }).status).toBe('pass')
    expect(cmd!.resolve({ ...page, source: 'iframe' }).status).toBe('pass')
    h.navigation.activePanelId = 'settings'
    expect(cmd!.resolve(page).status).toBe('pass')
    h.navigation.activePanelId = null
    const stale = cmd!.resolve(page)
    expect(stale.status).toBe('handled')
    h.navigation.key = 'B'
    if (stale.status === 'handled') stale.run()
    const target = cmd!.resolve({ region: 'editable', modal: null })
    expect(target.status).toBe('handled')
    if (target.status === 'handled') target.run()
    expect(openA).not.toHaveBeenCalled()
    expect(openB).toHaveBeenCalledOnce()
    const duplicate = opener({ sessionId: 'B' }, true)!('B', vi.fn())
    expect(cmd!.resolve(page).status).toBe('pass')
    duplicate()
    offB(); offA()
    expect(cmd!.resolve(page).status).toBe('pass')
    expect(h.append).not.toHaveBeenCalled()
    expect(h.execute).not.toHaveBeenCalled()
  } finally { await h.ctx.fiber.dispose() }
  expect(h.releaseShortcut).toHaveBeenCalledOnce()
})

it('默认组合被宿主拒绝时保留可自定义的无绑定旁问动作', () => {
  const dispose = vi.fn()
  const register = vi.fn<ShortcutRegistry['register']>().mockImplementationOnce(() => { throw new Error('conflict') }).mockReturnValueOnce(dispose)
  const release = registerBtwShortcut({ register }, translate(), () => undefined, createShortcutTargets())
  expect(register).toHaveBeenCalledTimes(2)
  expect(register.mock.calls[1]?.[0]).toMatchObject({ id: BTW_SHORTCUT_ID, defaults: {} })
  release()
  expect(dispose).toHaveBeenCalledOnce()
})

it('每个贴回入口只追加到自己的主草稿，绝不调用消息发送或 BTW 后端', async () => {
  const h = await setup()
  try {
    const a = h.bubbleDock({ sessionId: 'session-A' }), b = h.bubbleDock({ sessionId: 'session-B' })
    const text = 'line one\n\n**two**'
    b.onInsert!(text); a.onInsert!('older answer')
    expect(h.append.mock.calls).toEqual([
      [{ sessionId: 'session-B' }, { prompt: `\n${text}`, whenDraftExists: 'append' }],
      [{ sessionId: 'session-A' }, { prompt: '\nolder answer', whenDraftExists: 'append' }],
    ])
    expect(h.focus).toHaveBeenCalledTimes(2)
    expect(h.execute).not.toHaveBeenCalled()
    expect(h.bubbleDock({ sessionId: 'child', subagent: {} }).onInsert).toBeUndefined()
  } finally { await h.ctx.fiber.dispose() }
})

function makeTabStorage() {
  const values = new Map<string, string>()
  const tab = {
    getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, text: string) => { values.set(key, text) },
    removeItem: (key: string) => { values.delete(key) },
  }
  return { tab, values }
}

it('同会话两标签各自重载自己的线程，用新请求 id 续聊、不重传历史，关窗只删自己的缓存', async () => {
  const tabs = [makeTabStorage(), makeTabStorage()]
  const ids: string[] = []
  for (const { tab } of tabs) {
    const h = await setup(tab)
    try {
      expect(h.store().getSnapshot()).toEqual([])
      const id = await h.store().ask('main', 'what?', 'ref')
      ids.push(id)
      await tick()
      const first = JSON.parse(h.execute.mock.calls[0]![1].slice('/btw-run '.length))
      expect(first).toEqual({ id, threadId: id, question: 'what?', reference: 'ref', locale: 'en' })
    } finally { await h.ctx.fiber.dispose() }
  }
  expect(new Set(ids).size).toBe(tabs.length)
  for (const [i, { tab, values }] of tabs.entries()) {
    const h = await setup(tab)
    const id = ids[i]!
    try {
      expect(h.execute).not.toHaveBeenCalled()
      expect(h.store().getSnapshot()).toMatchObject([{ id, nativeThread: true, answer: '回答' }])
      await h.store().followUp(id, 'why?')
      await tick()
      const request = JSON.parse(h.execute.mock.calls[0]![1].slice('/btw-run '.length))
      expect(request).toEqual({ id: expect.any(String), threadId: id, resume: true, question: 'why?', reference: 'ref', locale: 'en' })
      expect(ids).not.toContain(request.id)
      await h.store().close(id)
      expect(h.execute.mock.calls[1]).toEqual(['main', `/btw-close ${request.id}`, [], undefined])
      expect(values.size).toBe(0)
    } finally { await h.ctx.fiber.dispose() }
  }
})

it('旧版标签页缓存仍可见；首次追问带历史补种，成功后只传线程标识续聊', async () => {
  const { tab } = makeTabStorage()
  const id = 'legacy-bubble'
  const saved = { question: 'what?', answer: 'legacy answer' }
  saveCompletedBubbles(tab, [{ id, sessionId: 'main', ...saved, phase: 'done' }])
  const h = await setup(tab)
  try {
    const store = h.store()
    expect(h.execute).not.toHaveBeenCalled()
    expect(store.getSnapshot()).toMatchObject([{ id, ...saved, phase: 'done' }])
    await store.followUp(id, 'why?')
    await tick()
    const initial = JSON.parse(h.execute.mock.calls[0]![1].slice('/btw-run '.length))
    expect(initial).toEqual({ id: expect.any(String), threadId: id, question: 'why?', history: [saved], locale: 'en' })
    expect(initial.id).not.toBe(id)
    await store.followUp(id, 'and then?')
    expect(h.execute.mock.calls[1]).toEqual(['main', `/btw-close ${initial.id}`, [], undefined])
    const next = JSON.parse(h.execute.mock.calls[2]![1].slice('/btw-run '.length))
    expect(next).toEqual({ id: expect.any(String), threadId: id, resume: true, question: 'and then?', locale: 'en' })
    expect(next.id).not.toBe(initial.id)
  } finally { await h.ctx.fiber.dispose() }
})

it('原生线程不可恢复时保留已完成问答和续聊标记，不降级重发历史', async () => {
  const { tab } = makeTabStorage()
  const saved = { id: 'native-bubble', sessionId: 'main', phase: 'done', nativeThread: true, question: 'first?', answer: 'completed answer' } as const
  saveCompletedBubbles(tab, [saved])
  const h = await setup(tab)
  try {
    const error = translate('en')('error.threadUnavailable')
    h.execute.mockResolvedValue({ ok: true, value: { result: { kind: 'error', text: error } } })
    const store = h.store()
    await store.followUp(saved.id, 'why?')
    await tick()
    expect(h.execute).toHaveBeenCalledTimes(1)
    const request = JSON.parse(h.execute.mock.calls[0]![1].slice('/btw-run '.length))
    expect(request).toEqual({ id: expect.any(String), threadId: saved.id, resume: true, question: 'why?', locale: 'en' })
    expect(store.getSnapshot()).toMatchObject([{
      id: saved.id, phase: 'error', error, nativeThread: true, history: [{ question: saved.question, answer: saved.answer }],
    }])
    expect(loadCompletedBubbles(tab)).toMatchObject([saved])
  } finally { await h.ctx.fiber.dispose() }
})

it('子代理不显示旁问候选或认领命令，普通分叉会话仍可用', async () => {
  const h = await setup()
  try {
    h.addresses.add('addressed-child')
    h.rows['listed-child'] = { origin: 'subagent', parentId: 'main' }
    h.rows['ordinary-fork'] = { parentId: 'main' }
    for (const id of ['addressed-child', 'listed-child']) {
      const session = { sessionId: id }
      await expect(h.commands.candidates(session)).resolves.toEqual([{ name: 'compact' }])
      expect(h.commands.matchSpace(session, '/btw')).toBeUndefined()
      expect(h.commands.dispatch({ session, candidate: { name: 'btw' } })).toBeUndefined()
      await expect(h.commands.matchEnter(session, '/btw 问题', new AbortController().signal, {})).rejects.toThrow('subagent')
      await expect(h.commands.execute(session, '/btw 问题')).resolves.toMatchObject({ kind: 'error' })
    }
    expect(h.commands.matchSpace({ sessionId: 'ordinary-fork' }, '/btw')).toHaveProperty('claim')
    expect(h.execute).not.toHaveBeenCalled()
  } finally { await h.ctx.fiber.dispose() }
})

it('已取得的认领在身份变成子代理后拒绝提交，避免迟到认领绕过检查', async () => {
  const h = await setup()
  try {
    const picked = h.commands.matchSpace({ sessionId: 'late-child' }, '/btw') as { claim: { submit: (args: string, ctx: Context, attachments: unknown[]) => Promise<unknown> } }
    h.addresses.add('late-child')
    await expect(picked.claim.submit('问题', h.ctx, [])).resolves.toMatchObject({ kind: 'error' })
    expect(h.execute).not.toHaveBeenCalled()
    expect(h.store().getSnapshot()).toEqual([])
  } finally { await h.ctx.fiber.dispose() }
})

it('子代理 dock 不挂划词旁问，但保留已有气泡的关闭入口', async () => {
  const h = await setup()
  try {
    const names = (session: SessionHint) => h.children(session).map(node => typeof node.type === 'function' ? node.type.name : node.type)
    expect(names({ sessionId: 'main', subagent: null })).toEqual(['SelectionAsk', 'BubbleDock'])
    expect(names({ sessionId: 'child', subagent: { address: {} } })).toEqual(['BubbleDock'])
    h.rows['old-child'] = { origin: 'subagent' }
    expect(names({ sessionId: 'old-child' })).toEqual(['BubbleDock'])
  } finally { await h.ctx.fiber.dispose() }
})

it('关闭比启动结果更早收到所有权拒绝时，不把仍在飞的请求当成没启动', async () => {
  const h = await setup()
  try {
    h.execute.mockImplementation(async (session: string, line: string) => {
      if (line.startsWith('/btw-close')) return { ok: false, error: {
        code: 'session/agent-busy', message: `session "${session}" is owned by subagent routing`,
      } }
      return new Promise(() => {})
    })
    const store = h.store()
    const id = await store.ask('child', '问题')
    await store.close(id)
    expect(store.getSnapshot()[0]).toMatchObject({ id, closeFailed: true, answer: '' })
    expect(h.execute).toHaveBeenCalledTimes(2)
  } finally { await h.ctx.fiber.dispose() }
})

it('关闭被围栏拒绝后，启动也以同一围栏拒绝时才本地移除', async () => {
  const h = await setup()
  let finishRun!: (value: unknown) => void
  try {
    h.execute.mockImplementation(async (session: string, line: string) => {
      if (line.startsWith('/btw-close')) return { ok: false, error: {
        code: 'session/agent-busy', message: `session "${session}" is owned by subagent routing`,
      } }
      return new Promise(resolve => { finishRun = resolve })
    })
    const store = h.store()
    const id = await store.ask('child', '问题')
    await store.close(id)
    expect(store.getSnapshot()).toHaveLength(1)
    finishRun({ ok: false, error: {
      code: 'session/agent-busy', message: 'session "child" is owned by subagent routing',
    } })
    await tick()
    expect(store.getSnapshot()).toEqual([])
  } finally { await h.ctx.fiber.dispose() }
})

it('关闭被围栏拒绝后启动仍成功时，保留答案和重试入口', async () => {
  const h = await setup()
  let finishRun!: (value: unknown) => void
  try {
    h.execute.mockImplementation(async (session: string, line: string) => {
      if (line.startsWith('/btw-close')) return { ok: false, error: {
        code: 'session/agent-busy', message: `session "${session}" is owned by subagent routing`,
      } }
      return new Promise(resolve => { finishRun = resolve })
    })
    const store = h.store()
    const id = await store.ask('child', '问题')
    await store.close(id)
    finishRun({ ok: true, value: { result: { kind: 'success', text: '迟到的回答' } } })
    await tick()
    expect(store.getSnapshot()[0]).toMatchObject({ id, answer: '迟到的回答', closeFailed: true })
  } finally { await h.ctx.fiber.dispose() }
})

it.each(['agent-busy', 'session/agent-busy'])('启动被所有权围栏明确拒绝后可本地关闭，不重复请求（%s）', async code => {
  const h = await setup()
  try {
    h.execute.mockResolvedValue({ ok: false, error: {
      code,
      message: 'session "child" is owned by subagent routing',
      details: { reason: 'use subagent delivery for this child session' },
    } })
    const store = h.store()
    const id = await store.ask('child', '问题')
    await tick()
    expect(store.getSnapshot()[0]).toMatchObject({
      phase: 'error',
      error: 'Side questions are not supported in subagent sessions. Use /btw in the main session.',
    })
    await store.close(id)
    expect(store.getSnapshot()).toEqual([])
    expect(h.execute).toHaveBeenCalledTimes(1)
  } finally { await h.ctx.fiber.dispose() }
})

it('已返回答案的请求在关闭时被围栏拒绝，仍保留答案和重试入口', async () => {
  const h = await setup()
  try {
    const store = h.store()
    const id = await store.ask('child', '问题')
    await tick()
    h.execute.mockResolvedValue({ ok: false, error: {
      code: 'session/agent-busy', message: 'session "child" is owned by subagent routing',
    } })
    await store.close(id)
    expect(store.getSnapshot()[0]).toMatchObject({ id, answer: '回答', closeFailed: true })
  } finally { await h.ctx.fiber.dispose() }
})

it('只凭 details.reason 也能认出所有权围栏，不依赖英文文案', async () => {
  const h = await setup()
  try {
    h.execute.mockResolvedValue({ ok: false, error: {
      code: 'session/agent-busy',
      message: 'subagent Sessions require their durable parent address',
      details: { reason: 'use subagent delivery for this child session' },
    } })
    const store = h.store()
    const id = await store.ask('child', '问题')
    await tick()
    await store.close(id)
    expect(store.getSnapshot()).toEqual([])
    expect(h.execute).toHaveBeenCalledTimes(1)
  } finally { await h.ctx.fiber.dispose() }
})

it('一般 agent-busy 或断网不丢弃气泡，保留关闭重试', async () => {
  const h = await setup()
  try {
    h.execute.mockResolvedValue({ ok: false, error: { code: 'session/agent-busy', message: '会话正忙' } })
    const store = h.store()
    const id = await store.ask('main', '问题')
    await tick()
    await store.close(id)
    expect(store.getSnapshot()[0]).toMatchObject({ id, closeFailed: true })
    expect(h.execute).toHaveBeenCalledTimes(2)
  } finally { await h.ctx.fiber.dispose() }
})

it('长耗时旁问断线恢复：execute 发生 Failed to fetch 时通过 query 接力取回答案', async () => {
  const h = await setup()
  try {
    let callCount = 0
    h.execute.mockImplementation(async (_session: string, line: string) => {
      callCount++
      if (line.includes('/btw-run')) {
        // 模拟 300s 长连接断开抛出 Failed to fetch
        return { ok: false, error: { code: 'network-error', message: 'client api: commands/execute failed: Failed to fetch' } }
      }
      if (line.includes('/btw-query')) {
        // 第一次查询正在运行，第二次查询成功完成
        if (callCount === 2) {
          return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ state: 'running' }) } } }
        }
        return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ state: 'done', result: { kind: 'success', text: '长耗时旁问最终答案' } }) } } }
      }
      return { ok: true, value: { result: { kind: 'success', text: '' } } }
    })
    const store = h.store()
    const id = await store.ask('main', '深度思考长问题')
    // 气泡处于 answering
    expect(store.getSnapshot().find(item => item.id === id)?.phase).toBe('answering')

    // 等待恢复轮询推进
    for (let i = 0; i < 40; i++) {
      await tick()
      await new Promise(r => setTimeout(r, 50))
      if (store.getSnapshot().find(item => item.id === id)?.phase === 'done') break
    }

    const item = store.getSnapshot().find(b => b.id === id)
    expect(item?.phase).toBe('done')
    expect(item?.answer).toBe('长耗时旁问最终答案')
    expect(item?.nativeThread).toBe(true)
    expect(item?.error).toBeUndefined()
  } finally { await h.ctx.fiber.dispose() }
})

it('第二轮断线时 HTTP、后备 query 和关闭都使用第二轮 id，不复用稳定的窗口 id', async () => {
  const h = await setup()
  try {
    const ok = (text: string) => ({ ok: true, value: { result: { kind: 'success', text } } })
    h.execute.mockResolvedValueOnce(ok('首答'))
      .mockResolvedValueOnce(ok('')) // 启动第二轮前，先确认第一轮资源已清理。
      .mockResolvedValueOnce({ ok: false, error: { code: 'network-error', message: 'Failed to fetch' } })
      .mockResolvedValueOnce(ok(JSON.stringify({ state: 'done', result: { kind: 'success', text: '恢复的追问回答' } })))
      .mockResolvedValue(ok(''))
    const http = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 404 }))
    window.fetch = http
    const store = h.store()
    const id = await store.ask('main', '首问', '原始引用')
    await tick()
    vi.useFakeTimers()
    await store.followUp(id, '追问')
    await vi.advanceTimersByTimeAsync(1_000)

    expect(h.execute.mock.calls[1]).toEqual(['main', `/btw-close ${id}`, [], undefined])
    const [, line, , signal] = h.execute.mock.calls[2]!
    expect(line).toMatch(/^\/btw-run /)
    const payload = JSON.parse(line.slice('/btw-run '.length))
    expect(payload).toEqual({ id: expect.any(String), threadId: id, resume: true, question: '追问', reference: '原始引用', locale: 'en' })
    expect(payload.id).not.toBe(id)
    expect(http).toHaveBeenCalledTimes(1)
    const [path, options] = http.mock.calls[0]!
    const url = new URL(String(path), 'https://test.invalid')
    expect(Object.fromEntries(url.searchParams)).toEqual({ session: 'main', id: payload.id })
    expect(options?.signal).toBe(signal)
    expect(h.execute.mock.calls[3]).toEqual(['main', `/btw-query ${payload.id}`, [], signal])
    expect(store.getSnapshot()).toMatchObject([{ id, phase: 'done', question: '追问', answer: '恢复的追问回答', history: [{ question: '首问', answer: '首答' }] }])
    await store.close(id)
    expect(h.execute.mock.calls.slice(4)).toEqual([['main', `/btw-close ${payload.id}`, [], undefined]])
  } finally { vi.useRealTimers(); await h.ctx.fiber.dispose() }
})

it('长耗时旁问轮询期间用户关闭气泡，立即停止轮询并触发关闭命令', async () => {
  const h = await setup()
  try {
    h.execute.mockImplementation(async (_session: string, line: string) => {
      if (line.includes('/btw-run')) {
        return { ok: false, error: { code: 'network-error', message: 'Failed to fetch' } }
      }
      if (line.includes('/btw-query')) {
        return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ state: 'running' }) } } }
      }
      if (line.includes('/btw-close')) {
        return { ok: true, value: { result: { kind: 'success', text: '' } } }
      }
      return { ok: true, value: { result: { kind: 'success', text: '' } } }
    })
    const store = h.store()
    const id = await store.ask('main', '取消测试题')
    await tick()

    // 用户在轮询期间关闭气泡
    await store.close(id)
    expect(store.getSnapshot()).toEqual([])
    expect(h.execute).toHaveBeenCalledWith('main', expect.stringContaining('/btw-close '), [], undefined)
  } finally { await h.ctx.fiber.dispose() }
})

it('HTTP 路由返回 404 时标记路由不可用，后续轮询不再发起 fetch 请求', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ status: 404, ok: false })
  const h = await setup()
  ;(window as any).fetch = fetchMock
  try {
    let queryCount = 0
    h.execute.mockImplementation(async (_session: string, line: string) => {
      if (line.includes('/btw-run')) {
        return { ok: false, error: { code: 'network-error', message: 'Failed to fetch' } }
      }
      if (line.includes('/btw-query')) {
        queryCount++
        if (queryCount === 1) {
          return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ state: 'running' }) } } }
        }
        return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ state: 'done', result: { kind: 'success', text: '404后正常取回答案' } }) } } }
      }
      return { ok: true, value: { result: { kind: 'success', text: '' } } }
    })
    const store = h.store()
    const id = await store.ask('main', '404测试题')

    for (let i = 0; i < 40; i++) {
      await tick()
      await new Promise(r => setTimeout(r, 50))
      if (store.getSnapshot().find(item => item.id === id)?.phase === 'done') break
    }

    const item = store.getSnapshot().find(b => b.id === id)
    expect(item?.phase).toBe('done')
    expect(item?.answer).toBe('404后正常取回答案')
    // 第一次探测到 404 后，后续轮询周期不再发起 fetch 请求
    expect(fetchMock).toHaveBeenCalledTimes(1)
  } finally {
    await h.ctx.fiber.dispose()
  }
})

it('HTTP 路由不可用时（404），长耗时任务在命令通道持续轮询超过 2 次仍能正常自愈并取回最终结果', async () => {
  vi.useFakeTimers()
  const fetchMock = vi.fn().mockResolvedValue({ status: 404, ok: false })
  const h = await setup()
  ;(window as any).fetch = fetchMock
  try {
    let queryCount = 0
    h.execute.mockImplementation(async (_session: string, line: string) => {
      if (line.includes('/btw-run')) {
        return { ok: false, error: { code: 'network-error', message: 'Failed to fetch' } }
      }
      if (line.includes('/btw-query')) {
        queryCount++
        if (queryCount < 5) {
          return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ state: 'running' }) } } }
        }
        return { ok: true, value: { result: { kind: 'success', text: JSON.stringify({ state: 'done', result: { kind: 'success', text: '多次轮询后最终完成' } }) } } }
      }
      return { ok: true, value: { result: { kind: 'success', text: '' } } }
    })
    const store = h.store()
    const id = await store.ask('main', '长耗时404测试')

    for (let i = 0; i < 10; i++) {
      await vi.advanceTimersByTimeAsync(2000)
      if (store.getSnapshot().find(item => item.id === id)?.phase === 'done') break
    }

    const item = store.getSnapshot().find(b => b.id === id)
    expect(item?.phase).toBe('done')
    expect(item?.answer).toBe('多次轮询后最终完成')
    expect(queryCount).toBeGreaterThanOrEqual(5)
  } finally {
    vi.useRealTimers()
    await h.ctx.fiber.dispose()
  }
})

it('所有查询通道持续网络报错且达到连续失败上限时，判定传输断开并结束轮询抛错', async () => {
  vi.useFakeTimers()
  const fetchMock = vi.fn().mockRejectedValue(new Error('Network dead'))
  const h = await setup()
  ;(window as any).fetch = fetchMock
  let queryCommands = 0
  try {
    h.execute.mockImplementation(async (_session: string, line: string) => {
      if (line.includes('/btw-run')) {
        return { ok: false, error: { code: 'network-error', message: 'Failed to fetch' } }
      }
      if (line.includes('/btw-query')) {
        queryCommands++
        return { ok: false, error: { code: 'network-error', message: 'Transport broken' } }
      }
      return { ok: true, value: { result: { kind: 'success', text: '' } } }
    })
    const store = h.store()
    const id = await store.ask('main', '网络彻底断开测试题')

    await vi.advanceTimersByTimeAsync(70_000)

    const item = store.getSnapshot().find(b => b.id === id)
    expect(item?.phase).toBe('error')
    expect(item?.error).toMatch(/Network connection lost|网络连接中断/)
    expect(queryCommands).toBeLessThanOrEqual(3)
  } finally {
    vi.useRealTimers()
    await h.ctx.fiber.dispose()
  }
})

it('conversation.chat.commandview 槽覆盖所有内部命令且返回 null，防止渲染通用命令卡片', async () => {
  const h = await setup()
  try {
    expect([...h.commandViews.keys()].sort()).toEqual(['btw-close', 'btw-query', 'btw-run'])
    for (const key of ['btw-close', 'btw-query', 'btw-run']) {
      expect(h.commandViews.get(key)!()).toBeNull()
    }
  } finally {
    await h.ctx.fiber.dispose()
  }
})
