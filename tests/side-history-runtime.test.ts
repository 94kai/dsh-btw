import { Context, Service } from '@deepseek-ai/cordis'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import AgentLoop from '@deepseek-ai/dsh-agent-loop'
import CommandRuntime from '@deepseek-ai/dsh-commands'
import LlmRuntime, { createUserMessage, LlmAdapter, ToolCallId, type GenerateOptions, type StreamChunk } from '@deepseek-ai/dsh-llm'
import SessionStore, { SessionId } from '@deepseek-ai/dsh-session'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SubagentRuntime from '@deepseek-ai/dsh-subagent'
import * as Fork from '@deepseek-ai/dsh-subagent-fork-in-process'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import { expect, it, vi } from 'vitest'
import * as plugin from '../src/index'
import { translate } from '../src/locales'
import { RUN_COMMAND } from '../src/shared'
import { setupHostTools } from './host-tools-fixture'

class MemoryWorkingDirectory extends Service {
  constructor(ctx: Context) { super(ctx, 'workingDirectory') }
  get(session: { header: { cwd?: string } }) { return session.header.cwd }
  async ensure(agent: { session: { header: { cwd?: string } } }) { return agent.session.header.cwd ?? process.cwd() }
  async set(_agent: unknown, path: string) { return path }
}

it('真实 btw-run：追问看到本窗问答和原引用，工具仍受限；新窗和父模型都看不到这些内容', async () => {
  const ctx = new Context()
  try {
    new MemoryWorkingDirectory(ctx)
    for (const service of [LlmRuntime, SessionStore, SessionProjectionRegistry, SystemPrompt, ToolRuntime, AgentRegistry, CommandRuntime]) await ctx.plugin(service).await()
    await setupHostTools(ctx)
    await ctx.plugin(AgentLoop, { agents: [] }).await()
    await ctx.plugin(SubagentRuntime).await()
    await ctx.plugin(Fork, { providerName: 'fork' }).await()
    await ctx.plugin(plugin).await()

    const executeTool = vi.fn(async () => 'should not execute')
    ctx.tools.register({ name: 'history_probe', description: 'Test tool guard', parameters: { type: 'object', properties: {} },
      output: { schema: { type: 'string' }, render: value => [{ type: 'text', text: String(value) }] }, execute: executeTool })
    const first = 'Side A: Give me a code.'
    const reference = 'Fixed selection: SABLE-92'
    const follow = 'Side A: Which code was that?'
    const unrelated = 'Side B: New window.'
    const code = 'ORBIT-419'
    const captured: string[] = []
    let probed = false
    class Adapter extends LlmAdapter {
      async resolveModel(provider: string, model: string) { return { provider, id: model, name: model } }
      async * stream(options: GenerateOptions): AsyncIterable<StreamChunk> {
        const input = JSON.stringify(options.messages)
        captured.push(input)
        let text = 'Parent baseline'
        if (input.includes(follow)) {
          if (!probed) {
            probed = true
            const id = ToolCallId('history-probe-call')
            yield { type: 'block-start', index: 0, blockType: 'tool-call' }
            yield { type: 'block-end', index: 0, block: { type: 'tool-call', id, name: 'history_probe', arguments: '{}' } }
            yield { type: 'finish', reason: { kind: 'tool-calls' } }
            return
          }
          text = [first, reference, code].every(marker => input.includes(marker)) ? `Recalled ${code}` : 'Missing context'
        } else if (input.includes(unrelated)) text = 'New window answer'
        else if (input.includes(first)) text = code
        yield { type: 'block-start', index: 0, blockType: 'text' }
        yield { type: 'block-end', index: 0, block: { type: 'text', text } }
        yield { type: 'finish', reason: { kind: 'stop' } }
      }
    }
    ctx.llm.registerAdapter(['test'], new Adapter())
    const parent = await ctx.agentLoop.create(SessionId('history-parent'), { provider: 'test', model: 'test' }, { cwd: process.cwd() })
    parent.followup(createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'Parent question' }] }))
    await parent.whenIdle()
    const baseline = JSON.stringify(parent.session.deriveMessages())
    const children = new Set<string>()
    ctx.on('agent/created', ({ agent }) => { children.add(agent.id); return undefined })
    const ask = async (payload: object) => (await ctx.commands.execute(parent, `/${RUN_COMMAND} ${JSON.stringify(payload)}`, [], new AbortController().signal))?.result

    const answer = await ask({ id: 'window-a-1', question: first, reference, locale: 'en' })
    expect(answer).toMatchObject({ kind: 'success', text: code })
    const history = [{ question: first, answer: answer!.text! }]
    expect(await ask({ id: 'window-a-2', question: follow, reference, history, locale: 'en' })).toMatchObject({ kind: 'success', text: `Recalled ${code}` })
    expect(captured.at(-1)).toContain('BTW allows text responses only')
    expect(executeTool).not.toHaveBeenCalled()

    expect(await ask({ id: 'window-b-1', question: unrelated, locale: 'en' })).toMatchObject({ kind: 'success', text: 'New window answer' })
    for (const marker of [first, code, follow, reference]) expect(captured.at(-1)).not.toContain(marker)
    expect(await ask({ id: 'window-b-2', question: 'Bad payload', locale: 'en', history: { secret: 'invalid' } })).toMatchObject({ kind: 'error', text: translate('en')('error.request') })
    expect(children.size).toBe(3) // 每个合法的请求新建一个子代理；无原生续轮，非法载荷不启动。
    await parent.whenIdle()
    expect(captured).toHaveLength(5) // 一次主任务、三次旁问（追问额外一步测试工具拒绝），无回传唤醒。
    expect(JSON.stringify(parent.session.deriveMessages())).toBe(baseline)
  } finally { await ctx.fiber.dispose() }
}, 15_000)
