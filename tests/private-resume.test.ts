import type { Context } from '@deepseek-ai/cordis'
import type { Agent, ResumeAgentOptions } from '@deepseek-ai/dsh-agent'
import { SessionId, type SessionEvent, type UserMessage } from '@deepseek-ai/dsh-session'
import * as subagents from '@deepseek-ai/dsh-subagent'
import { describe, expect, it, vi } from 'vitest'
import { SIDE_MAX_OUTPUT_TOKENS } from '../src/limits'
import { resumePrivateChild } from '../src/server/private-resume'

const parentId = SessionId('parent')
const childId = SessionId('side')
type Listener = (...args: unknown[]) => unknown

function fixture() {
  const listeners = new Map<string, Listener[]>()
  const log: SessionEvent[] = []
  const ownEvents = [{
    type: 'subagent/descriptor',
    data: subagents.snapshotSubagentDescriptor({ mode: 'continuable', provider: 'fork', label: 'BTW' }),
  }]
  const session = {
    header: { id: childId, origin: 'subagent', parentSession: parentId, agentPreset: undefined as string | undefined },
    get seq() { return log.length },
    ownEvents: () => ownEvents,
  }
  const mount = vi.fn(async (_ctx: Context, _preset: string) => {})
  const composeFrom = vi.fn((_ctx: Context, parent: Context) => { expect(parent).toBe(childCtx) })
  const restrict = vi.fn()
  const childCtx = {
    get: (key: string) => key === 'agentPresets' ? { mount, composeFrom } : undefined,
    on: (key: string, listener: Listener) => { listeners.set(key, [...(listeners.get(key) ?? []), listener]) },
    systemPrompt: { context: vi.fn(), getContextOrder: () => 0, section: vi.fn(), getSectionOrder: () => 0 },
    tools: { restrict },
  } as unknown as Context
  const inbox = { nextTurn: [] as UserMessage[], nextStep: [] as UserMessage[] }
  let idle = () => {}
  const idlePromise = new Promise<void>(resolve => { idle = resolve })
  const current = vi.fn(() => ({ provider: 'stored-provider', model: 'stored-model' }))
  const select = vi.fn()
  const followup = vi.fn((input: UserMessage) => { inbox.nextTurn.push(input) })
  const agent = { id: childId, ctx: childCtx, status: 'idle', session, inbox, model: { current, select }, followup, whenIdle: () => idlePromise } as unknown as Agent
  let publishing = false
  const dispose = vi.fn(async () => {
    expect(publishing).toBe(false)
    inbox.nextTurn.length = 0
    inbox.nextStep.length = 0
    idle()
  })
  const beforeCreated = vi.fn()
  const resume = vi.fn(async (options: ResumeAgentOptions) => {
    await options.setup?.(childCtx, agent)
    beforeCreated()
    for (const listen of listeners.get('agent/created') ?? []) await listen({ agent, source: 'resume' })
    return { agent, dispose }
  })
  const ctx = { get: () => ({ get: () => undefined, resume }) } as unknown as Context
  const controller = new AbortController()
  const protect = vi.fn()
  const start = () => resumePrivateChild(ctx, {
    childId, parentId, question: 'Just the new question', maxTokens: 256_000,
    signal: controller.signal, protect,
  })
  function emit(key: string, ...args: unknown[]) {
    for (const listen of listeners.get(key) ?? []) listen(...args)
  }
  function append<T extends SessionEvent['type']>(type: T, data: Extract<SessionEvent, { type: T }>['data'], opts = {}) {
    const event = { type, data, seq: log.length, time: 0, ...opts } as SessionEvent
    log.push(event)
    publishing = true
    try { emit('session/event', session, event) } finally { publishing = false }
    return event
  }
  function assistant(turn: number, text: string) {
    return append('assistant/message', {
      turn, step: 1, stream: [], message: {
        id: `assistant-${turn}` as UserMessage['id'], role: 'assistant',
        content: [{ type: 'text', text }], source: { kind: 'model', provider: 'stored-provider', model: 'stored-model' },
      },
    }, { surfaceOp: 'append' })
  }
  return {
    start, childCtx, session, ownEvents, inbox, mount, restrict, select,
    protect, resume, followup, dispose, controller, beforeCreated, idle, emit, append, assistant, agent,
  }
}

const hasComposition = typeof subagents.applyChildComposition === 'function'
  && typeof subagents.foldSubagentDescriptor === 'function'
  && typeof subagents.snapshotSubagentDescriptor === 'function'

describe.skipIf(!hasComposition)('private same-child continuation', () => {
  it('writes one new identified input and returns only that committed turn after disposal', async () => {
    const f = fixture()
    f.session.header.agentPreset = 'original-preset'
    const oldAnswer = f.assistant(1, 'Old answer')
    const run = await f.start()
    expect(f.protect).toHaveBeenCalledWith(f.agent)
    expect(f.mount).toHaveBeenCalledWith(f.childCtx, 'original-preset')
    expect(f.select).not.toHaveBeenCalled()
    expect(f.resume.mock.calls[0]?.[0]).toMatchObject({ resumeSessionId: childId, agentOptions: { maxTokens: SIDE_MAX_OUTPUT_TOKENS } })
    const input = f.followup.mock.calls[0]![0]
    expect(input).toMatchObject({ id: expect.any(String), source: { kind: 'user' }, content: [{ type: 'text', text: 'Just the new question' }] })
    f.emit('session/event', f.session, oldAnswer)
    f.append('turn/start', { turn: 2 })
    f.emit('agent/inbox/claimed', { agent: f.agent, message: input, turn: 2 })
    f.append('user/message', input, { surfaceOp: 'append' })
    f.assistant(2, 'Current answer')
    f.assistant(3, 'Unrelated answer')
    f.append('turn/end', { turn: 3, reason: { kind: 'completed' } })
    expect(f.dispose).not.toHaveBeenCalled()
    f.append('turn/end', { turn: 2, reason: { kind: 'completed' } })
    expect(await run.result).toEqual({ stopReason: 'completed', output: [{ type: 'text', text: 'Current answer' }] })
    await run.dispose()
    expect(f.dispose).toHaveBeenCalledTimes(1)
  })

  it('does not accept an inherited descriptor in lieu of the child descriptor', async () => {
    const f = fixture()
    // The saved log can still contain a parent's descriptor, which ownEvents excludes.
    const descriptor = f.ownEvents.pop()!.data
    f.append('subagent/descriptor', descriptor)
    await expect(f.start()).rejects.toThrow('not a continuable BTW child')
    expect(f.protect).not.toHaveBeenCalled()
    expect(f.followup).not.toHaveBeenCalled()
  })

  it.each(['before setup', 'during publication'])('rejects foreign pending work %s without waking or deleting it', async stage => {
    const f = fixture()
    const foreign: UserMessage = { id: 'foreign' as UserMessage['id'], role: 'user', source: { kind: 'user' }, content: [] }
    if (stage === 'before setup') f.inbox.nextTurn.push(foreign)
    else f.beforeCreated.mockImplementation(() => { f.inbox.nextStep.push(foreign) })
    await expect(f.start()).rejects.toThrow('another pending input')
    expect(f.followup).not.toHaveBeenCalled()
    expect(f.dispose).not.toHaveBeenCalled() // factory rollback has no published handle to dispose
    expect([...f.inbox.nextStep, ...f.inbox.nextTurn]).toEqual([foreign])
  })

  it('quiescence cannot promote an unrelated or missing durable result', async () => {
    const f = fixture()
    const run = await f.start()
    f.append('turn/start', { turn: 9 })
    f.assistant(9, 'An answer with no matching admitted input')
    f.idle()
    await expect(run.result).rejects.toThrow('without settling this question')
    expect(f.dispose).toHaveBeenCalledTimes(1)
  })

  it('releases a paused writer and clears this request before its inbox claim', async () => {
    const f = fixture()
    const run = await f.start()
    expect(f.inbox.nextTurn).toHaveLength(1)
    f.controller.abort(new Error('closed in bubble'))
    await expect(run.result).rejects.toThrow('closed in bubble')
    expect(f.inbox.nextTurn).toEqual([])
    await run.dispose()
    expect(f.dispose).toHaveBeenCalledTimes(1)
  })
})
