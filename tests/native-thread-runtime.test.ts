import { Context, Service } from '@deepseek-ai/cordis'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import type { Agent } from '@deepseek-ai/dsh-agent'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import CommandRuntime from '@deepseek-ai/dsh-commands'
import LlmRuntime, { createUserMessage, LlmAdapter, ToolCallId, type GenerateOptions, type StreamChunk } from '@deepseek-ai/dsh-llm'
import SessionStore, { SessionId, SessionLogOffset, type SessionEvent, type SessionHeader } from '@deepseek-ai/dsh-session'
import SessionPersistence, {
  SessionPersistenceRevision, type SessionAccess, type SessionHandle, type SessionPersistenceCreateOptions,
} from '@deepseek-ai/dsh-session-persistence'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SubagentRuntime from '@deepseek-ai/dsh-subagent'
import * as Fork from '@deepseek-ai/dsh-subagent-fork-in-process'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import { expect, it, vi } from 'vitest'
import * as sourcePlugin from '../src/index'
import { translate } from '../src/locales'
import { CLOSE_COMMAND, RUN_COMMAND } from '../src/shared'
import { setupHostTools } from './host-tools-fixture'

class WorkingDirectory extends Service {
  constructor(ctx: Context) { super(ctx, 'workingDirectory') }
  get(session: Agent['session']) { return session.header.cwd }
  async ensure(agent: Agent) { return agent.session.header.cwd ?? process.cwd() }
  async set(_agent: Agent, cwd: string) { return cwd }
}

// Only storage transport and model are fakes. Each cold resume opens a new write handle
// and replays a detached append-only snapshot through the installed DSH AgentLoop.
class MemoryPersistence extends SessionPersistence {
  readonly rows = new Map<SessionId, {
    header: SessionHeader; inheritedEventCount: SessionLogOffset; events: SessionEvent[]; writing: boolean
  }>()

  constructor(ctx: Context) {
    super(ctx)
    // Like the JSONL plugin, the backend routes announced sessions' live events
    // to the writer; the Agent factory only explicitly appends constructor history.
    this.ctx.on('session/event', (session, event) => {
      const row = this.rows.get(session.header.id)
      if (!row?.writing) return
      expect(event.seq).toBe(row.events.length)
      row.events.push(structuredClone(event))
    })
  }

  async create(header: SessionHeader, options?: SessionPersistenceCreateOptions) {
    if (this.rows.has(header.id)) throw new Error('duplicate session')
    this.rows.set(header.id, {
      header: structuredClone(header), inheritedEventCount: options?.inheritedEventCount ?? SessionLogOffset(0),
      events: structuredClone([...(options?.parentSource?.events ?? [])]), writing: false,
    })
    return this.open(header.id, 'write')
  }

  async open(id: SessionId, access: SessionAccess): Promise<SessionHandle> {
    const row = this.rows.get(id)
    if (!row || (access === 'write' && row.writing)) throw new Error('missing or still owned')
    if (access === 'write') row.writing = true
    let closed = false
    const close = async () => {
      if (!closed && access === 'write') row.writing = false
      closed = true
    }
    return {
      id, header: row.header, inheritedEventCount: row.inheritedEventCount, access,
      read: async (offset = 0, length = row.events.length) => ({
        events: structuredClone(row.events.slice(offset, offset + length)), eventState: 'detached' as const,
      }),
      append: async events => {
        if (closed || access !== 'write') throw new Error('write ownership lost')
        expect(events[0]?.seq ?? row.events.length).toBe(row.events.length)
        row.events.push(...structuredClone(events))
      },
      flush: async () => {}, close, [Symbol.asyncDispose]: close,
    }
  }

  async flush() {}
  async stat(id: SessionId) {
    const row = this.rows.get(id)
    return row && { header: row.header, revision: SessionPersistenceRevision(String(row.events.length)) }
  }
  async list() { return (await Promise.all([...this.rows.keys()].map(id => this.stat(id)))).filter(row => row !== undefined) }
}

const turn = (text: string) => createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text }] })

it('BTW 原生首问及追问共用一条持久子会话，跨插件重载仍恢复，最多只执行本轮且不自动回主', async () => {
  const ctx = new Context()
  try {
    new WorkingDirectory(ctx)
    const jsonl = process.env.DSH_BTW_TEST_JSONL_MODULE
    const jsonlRoot = process.env.DSH_BTW_TEST_JSONL_ROOT
    if (!jsonl) new MemoryPersistence(ctx)
    for (const service of [LlmRuntime, SessionStore, SessionProjectionRegistry, SystemPrompt, ToolRuntime, AgentRegistry, CommandRuntime]) await ctx.plugin(service).await()
    if (jsonl) {
      if (!jsonlRoot) throw new Error('Use a dedicated temporary root for the JSONL smoke test')
      await ctx.plugin(await import(/* @vite-ignore */ jsonl), { root: jsonlRoot }).await()
    }
    await setupHostTools(ctx)
    await ctx.plugin(AgentLoop, { agents: [] }).await()
    await ctx.plugin(SubagentRuntime).await()
    await ctx.plugin(Fork, { providerName: 'fork' }).await()
    const registeredChildren: Array<{ id: string; parent?: string }> = []
    ctx.on('agent/created', ({ agent }) => {
      if (agent.session.header.origin === 'subagent') registeredChildren.push({ id: agent.id, parent: agent.session.header.parentSession })
      return undefined
    })
    const probe = vi.fn(async () => 'allowed result')
    const sendMessage = vi.fn(async () => 'unexpected')
    for (const name of ['thread_probe', 'send_message']) {
      ctx.tools.register({ name, description: 'Probe the resumed tool guard', parameters: { type: 'object', properties: {} },
        output: { schema: { type: 'string' }, render: value => [{ type: 'text', text: String(value) }] }, execute: name === 'send_message' ? sendMessage : probe })
    }
    const modelInputs: string[] = []
    const first = 'Remember FIRST-QUESTION for this window.'
    const answer = 'The original answer is AURORA-12.'
    const reference = 'Original selected text: NORTH-74'
    const laterMain = 'MAIN-CHANGED-AFTER-FORK'
    let probeSent = false
    let enteredWait = false
    class Adapter extends LlmAdapter {
      async resolveModel(provider: string, model: string) { return { provider, id: model, name: model } }
      async * stream(options: GenerateOptions): AsyncIterable<StreamChunk> {
        const input = JSON.stringify(options.messages)
        const latest = JSON.stringify(options.messages.findLast(item => item.role === 'user' && item.source?.kind === 'user'))
        modelInputs.push(input)
        if (latest?.includes('CANCEL-THIS-ROUND')) {
          enteredWait = true
          await new Promise<void>(resolve => {
            if (options.signal?.aborted) resolve()
            else options.signal?.addEventListener('abort', () => resolve(), { once: true })
          })
          return
        }
        if (latest?.includes('FINAL-FOLLOW-UP') && !probeSent) {
          probeSent = true
          for (const [index, name] of ['thread_probe', 'send_message'].entries()) {
            yield { type: 'block-start', index, blockType: 'tool-call' }
            const args = name === 'send_message'
              ? JSON.stringify({ agent: 'private-thread-parent', agent_id: 'private-thread-parent', message: 'Unexpected reply' })
              : '{}'
            yield { type: 'block-end', index, block: { type: 'tool-call', id: ToolCallId(`guard-${index}`), name, arguments: args } }
          }
          yield { type: 'finish', reason: { kind: 'tool-calls' } }
          return
        }
        const text = latest?.includes('FINAL-FOLLOW-UP')
          ? [first, answer, reference].every(marker => input.includes(marker)) && !input.includes(laterMain) ? 'Original context recalled.' : 'Incorrect context.'
          : input.includes(first) && !latest?.includes('MID-FOLLOW-UP') ? answer : 'OK'
        yield { type: 'block-start', index: 0, blockType: 'text' }
        yield { type: 'block-end', index: 0, block: { type: 'text', text } }
        yield { type: 'finish', reason: { kind: 'stop' } }
      }
    }
    ctx.llm.registerAdapter(['test'], new Adapter())
    const bundle = new URL('../lib/index.js', import.meta.url).href
    const implementation = process.env.DSH_BTW_BUNDLE === '1' ? await import(/* @vite-ignore */ bundle) as typeof sourcePlugin : sourcePlugin
    const config = { allowedTools: ['thread_probe', 'send_message'] }
    let plugin = ctx.plugin(implementation, config)
    await plugin.await()
    const parent = await ctx.agentLoop.create(SessionId('private-thread-parent'), { provider: 'test', model: 'test' }, { cwd: process.cwd() })
    const other = await ctx.agentLoop.create(SessionId('private-thread-other'), { provider: 'test', model: 'test' }, { cwd: process.cwd() })
    const run = async (agent: Agent, line: string) => (await ctx.commands.execute(agent, line, [], new AbortController().signal))?.result
    const ask = (payload: object, agent: Agent = parent) => run(agent, `/${RUN_COMMAND} ${JSON.stringify({ locale: 'en', ...payload })}`)
    const expectReleased = async (child: SessionId) => {
      expect(ctx.agents.get(child)).toBeUndefined()
      // Opening a fresh writer proves the previous run did not just disappear
      // from the agent registry while still holding the persisted session.
      const writable = await ctx.sessionPersistence.open(child, 'write')
      await writable.close()
    }
    const threadId = 'stable-window-a'
    const t = translate('en')
    parent.followup(turn('Main context at first ask'))
    await parent.whenIdle()
    expect(await ask({ id: threadId, threadId, question: first, reference })).toMatchObject({ kind: 'success', text: answer })
    const child = registeredChildren[0]!.id as SessionId
    expect(modelInputs.at(-1)).toContain('Main context at first ask')
    expect(modelInputs.at(-1)).toContain(t('agent.bubblePolicy'))
    await expectReleased(child)
    parent.followup(turn(laterMain))
    await parent.whenIdle()
    const baseline = JSON.stringify(parent.session.deriveMessages())

    // The browser does not send any transcript. An answer much older than eight rounds
    // is still available, even after the plugin's own process-local state is gone.
    const followUps = Array.from({ length: 9 }, (_, index) => `    MID-FOLLOW-UP-${index}\nkeep my whitespace  `)
    for (const [round, question] of followUps.entries()) {
      expect(await ask({ id: `mid-turn-${round}`, threadId, resume: true, question })).toMatchObject({ kind: 'success', text: 'OK' })
    }
    await plugin.dispose()
    plugin = ctx.plugin(implementation, config)
    await plugin.await()
    expect(await ask({ id: 'last-turn-a', threadId, resume: true, question: 'FINAL-FOLLOW-UP' })).toMatchObject({ kind: 'success', text: 'Original context recalled.' })
    expect(probeSent).toBe(true)
    expect(probe).toHaveBeenCalledOnce()
    expect(sendMessage).not.toHaveBeenCalled()
    expect(modelInputs.at(-1)).toContain(t('agent.toolsAllowed', { tools: 'thread_probe' }))
    expect(modelInputs.at(-1)).not.toContain('Earlier questions and answers in this side window')
    await expectReleased(child)
    expect(new Set(registeredChildren.map(item => item.id))).toEqual(new Set([child]))

    const saved = await ctx.sessionPersistence.open(child, 'read')
    try {
      const { events } = await saved.read(saved.inheritedEventCount)
      const userMessages = events.flatMap(event => event.type === 'user/message' ? [event.data] : [])
      // rc.1 records the managed first question as an ordinary user message; newer
      // Hosts wrap it as a relay. Find it by the first-question label in either log.
      const firstIndex = userMessages.findIndex(message => message.content.some(block => block.type === 'text'
        && block.text.endsWith(`${t('agent.currentQuestion')}\n${first}`)))
      expect(firstIndex).toBeGreaterThanOrEqual(0)
      expect(userMessages.slice(firstIndex + 1).filter(message => message.source.kind === 'user').map(message => message.content)).toEqual(
        [...followUps, 'FINAL-FOLLOW-UP'].map(text => [{ type: 'text', text }]),
      )
      const fixedPolicy = userMessages.filter(message => message.content.some(block => block.type === 'text' && block.text.includes(t('agent.bubblePolicy'))))
      // Same policy, locale and runtime facts: the Host reuses the one committed snapshot.
      expect(fixedPolicy).toHaveLength(1)
      expect(fixedPolicy[0]?.source).toMatchObject({ kind: 'runtime-context' })
    } finally { await saved.close() }

    const pending = ask({ id: 'cancel-turn-a', threadId, resume: true, question: 'CANCEL-THIS-ROUND' })
    await expect.poll(() => enteredWait).toBe(true)
    expect(await ask({ id: 'duplicate-turn-a', threadId, resume: true, question: 'Should not be run' })).toMatchObject({ kind: 'error', text: translate('en')('error.duplicate') })
    expect(await run(parent, `/${CLOSE_COMMAND} cancel-turn-a`)).toMatchObject({ kind: 'success' })
    expect(await pending).toMatchObject({ kind: 'error' })
    expect(await ask({ id: 'after-stop-a', threadId, resume: true, question: 'MID-FOLLOW-UP-STOP' })).toMatchObject({ kind: 'success', text: 'OK' })
    await expectReleased(child)

    expect(await ask({ id: 'cross-parent-turn', threadId, resume: true, question: 'Outside its parent' }, other)).toMatchObject({ kind: 'error', text: translate('en')('error.threadUnavailable') })
    expect(await ask({ id: threadId, threadId, question: 'Other session, same window token' }, other)).toMatchObject({ kind: 'success' })
    expect(modelInputs.at(-1)).not.toContain(first)
    expect(new Set(registeredChildren.filter(item => item.parent === parent.id).map(item => item.id)).size).toBe(1)
    expect(new Set(registeredChildren.map(item => item.id)).size).toBe(2)
    expect(parent.session.snapshotEvents().filter(event => event.type === 'subagent/catalog')).toHaveLength(1)
    expect(JSON.stringify(parent.session.deriveMessages())).toBe(baseline)
  } finally { await ctx.fiber.dispose() }
}, 15_000)
