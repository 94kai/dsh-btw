import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { describe, expect, it, vi } from 'vitest'
import type { Context as ContextType } from '@deepseek-ai/cordis'
import type { ToolRuntime as RuntimeType } from '@deepseek-ai/dsh-tools'
import type { CommandDefinition } from '@deepseek-ai/dsh-commands'
import type { PromptContext } from '@deepseek-ai/dsh-system-prompt'
import { apply } from '../src/index'
import { translate } from '../src/locales'
import { RUN_COMMAND } from '../src/shared'
import { executeSingleTool, setupHostTools } from './host-tools-fixture'

/**
 * 设置项的真实宿主接线回归：证明「配置真的走到了执行期与提示词」，
 * 而不只是在 schema 里存在。用真实 `ToolRuntime` 而不是替身，
 * 闸门挂在 `ctx.tools.guard()` 上的链路才被覆盖。
 *
 * 两个时序细节决定了断言必须按下面的方式写：
 * 1. 闸门只认领自己登记的旁问代理（`protection.ownId(childId)`），未认领的 agent
 *    一律放行；工具探针必须在子代理运行的 `startActivation` 回调里执行。
 * 2. 运行时规则随 `agent/created` 注册在子代理自己的 context 上；首次提问的
 *    prompt 单独记录，不能混入本应放在动态 context 的规则。
 */

const runtimeRoot = process.env.DSH_RUNTIME_ROOT ?? fileURLToPath(new URL('../node_modules', import.meta.url))
const modulePath = (name: string) => pathToFileURL(join(runtimeRoot, '@deepseek-ai', name, 'lib', 'index.js')).href
const runtimeVersion = JSON.parse(readFileSync(join(runtimeRoot, '@deepseek-ai', 'dsh-tools', 'package.json'), 'utf8')).version

const load = async () => {
  const { Context } = await import(/* @vite-ignore */ modulePath('cordis')) as { Context: typeof ContextType }
  const { ToolRuntime } = await import(/* @vite-ignore */ modulePath('dsh-tools')) as { ToolRuntime: typeof RuntimeType }
  const { createScope } = await import(/* @vite-ignore */ modulePath('dsh-scope')) as {
    createScope(ctx: ContextType, key: object): { ctx: ContextType; dispose(): Promise<void> }
  }
  return { Context, ToolRuntime, createScope }
}

const setupTools = async (ctx: ContextType, ToolRuntime: typeof RuntimeType) => {
  if (!ctx.tools) new ToolRuntime(ctx)
  await setupHostTools(ctx, runtimeRoot)
}

interface Probe {
  name: string
  args?: unknown
  /** `child` 在子代理运行中执行；`main` 在旁问结束后以主任务身份执行。 */
  when: 'child' | 'main'
}

interface CallResult {
  name: string
  when: Probe['when']
  isError: boolean | undefined
  content: string
}

interface Harness {
  execute: ReturnType<typeof vi.fn>
  sendMessage: ReturnType<typeof vi.fn>
  prompts: string[]
  policies: string[]
  calls: CallResult[]
  ask(question: string): Promise<{ kind: string; text?: string } | undefined>
  dispose(): Promise<void>
}

const harness = async (config: unknown, probes: readonly Probe[]): Promise<Harness> => {
  const { Context, ToolRuntime, createScope } = await load()
  const ctx = new Context()
  const rootContext = vi.fn(() => () => {})
  ctx.provide('systemPrompt', {
    tools: () => () => {}, section: () => () => {}, getSectionOrder: () => 0,
    context: rootContext, getContextOrder: () => 0,
  })
  await setupTools(ctx, ToolRuntime)
  const commands = new Map<string, CommandDefinition>()
  ctx.provide('commands', { register: (command: CommandDefinition) => { commands.set(command.name, command); return () => { commands.delete(command.name) } } })
  const execute = vi.fn(async () => 'executed')
  ctx.tools.register({
    name: 'pele_draw',
    description: '测试用图表工具',
    parameters: { type: 'object', properties: {} },
    output: { schema: { type: 'string' }, render: value => [{ type: 'text', text: String(value) }] },
    execute,
  })
  const sendMessage = vi.fn(async () => 'sent')
  ctx.tools.register({
    name: 'send_message',
    description: '给另一个代理发消息',
    parameters: { type: 'object', properties: { agent_id: { type: 'string' }, message: { type: 'string' } }, required: ['agent_id', 'message'] },
    output: { schema: { type: 'string' }, render: value => [{ type: 'text', text: String(value) }] },
    execute: sendMessage,
  })
  const prompts: string[] = []
  const policies: string[] = []
  const calls: CallResult[] = []
  const main = { id: 'main', session: { header: { id: 'main' } }, options: { maxTokens: 4096 } }
  const run = async (probe: Probe, agent?: object) => {
    const outcome = await executeSingleTool(ctx.tools, {
      name: probe.name,
      callId: `call-${calls.length + 1}`,
      arguments: probe.args ?? {},
      ...(agent === undefined ? {} : { agent }),
      signal: new AbortController().signal,
    })
    calls.push({ name: probe.name, when: probe.when, isError: outcome.isError, content: JSON.stringify(outcome.content) })
  }
  ctx.provide('subagents', {
    getProvider: () => ({ inheritsParentContext: true, capabilities: { agentOptions: true } }),
    startActivation: async (spec: { childId: string; request: { parent: typeof main; prompt: readonly { type: string; text: string }[] } }) => {
      prompts.push(spec.request.prompt.map(block => block.text).join(''))
      const contexts = new Map<string, PromptContext>()
      const child = {
        id: spec.childId,
        session: { header: { id: spec.childId, parentSession: spec.request.parent.session.header.id } },
        ctx: {
          get tools(): ContextType['tools'] { return scope.ctx.tools },
          systemPrompt: {
            getContextOrder: () => 0,
            context: (entry: PromptContext) => {
              contexts.set(entry.name, entry)
              return () => { contexts.delete(entry.name) }
            },
          },
        },
      }
      const scope = createScope(ctx, child)
      try {
        ctx.emit('agent/created', { agent: child } as never)
        const policy = contexts.get('michengai-btw:policy')
        policies.push(typeof policy?.text === 'function' ? policy.text({ scope: child }) : policy?.text ?? '')
        for (const probe of probes) {
          if (probe.when === 'child') await run(probe, child)
        }
        return { result: Promise.resolve({ stopReason: 'completed', output: [{ type: 'text', text: '回答' }] }), dispose: () => scope.dispose() }
      } catch (error) {
        await scope.dispose()
        throw error
      }
    },
  })
  const plugin = config === undefined ? ctx.plugin(apply) : ctx.plugin(apply, config as never)
  await plugin.await()
  let requestSeq = 0
  return {
    execute,
    sendMessage,
    prompts,
    policies,
    calls,
    ask: async (question: string) => {
      const answer = await commands.get(RUN_COMMAND)!.handler({
        agent: main,
        // id 必须匹配 /^[a-zA-Z0-9-]{8,80}$/（见 parseRequest），中文只能出现在 question 里。
        rawInput: JSON.stringify({ id: `req-${String(requestSeq++).padStart(8, '0')}`, question }),
        signal: new AbortController().signal,
      } as never) as { kind: string; text?: string } | undefined
      // 旁问已结束、id 已释放：此时以主任务身份调用同名工具。
      for (const probe of probes) {
        if (probe.when === 'main') await run(probe, main)
      }
      expect(rootContext).not.toHaveBeenCalled()
      return answer
    },
    dispose: async () => { await plugin.dispose(); await ctx.fiber.dispose() },
  }
}

const childProbe: Probe = { name: 'pele_draw', when: 'child' }
const childSend: Probe = { name: 'send_message', args: { agent_id: 'main', message: '请求回传' }, when: 'child' }
const t = translate()

describe(`DSH ${runtimeVersion} 旁问设置项接线`, () => {
  it('未配置时拒绝普通和回传工具，只在子规则中写入默认权限', async () => {
    const h = await harness(undefined, [childProbe, childSend])
    expect(await h.ask('未配置')).toMatchObject({ kind: 'success' })
    expect(h.calls.map(call => call.isError)).toEqual([true, true])
    for (const call of h.calls) expect(call.content).toContain('BTW 仅允许文字回答，禁止执行任何工具。')
    expect(h.execute).not.toHaveBeenCalled()
    expect(h.sendMessage).not.toHaveBeenCalled()
    expect(h.policies[0]).toContain(t('agent.promptPrefix'))
    expect(h.policies[0]).toContain(t('agent.bubblePolicy'))
    expect(h.policies[0]).toContain(t('agent.toolsDenied'))
    expect(h.prompts[0]).toContain('未配置')
    expect(h.prompts[0]).not.toContain(t('agent.promptPrefix'))
    expect(h.prompts[0]).not.toContain(t('agent.bubblePolicy'))
    expect(h.prompts[0]).not.toContain(t('agent.toolsDenied'))
    await h.dispose()
  })

  it('配置白名单仍硬禁 send_message，规则与拒绝文案仅列出有效工具', async () => {
    const h = await harness({ allowedTools: ['send_message', ' send_message ', 'pele_draw'] }, [childProbe, childSend])
    expect(await h.ask('放行图表')).toMatchObject({ kind: 'success' })
    expect(h.calls.map(call => call.isError)).toEqual([false, true])
    expect(h.execute).toHaveBeenCalledOnce()
    expect(h.sendMessage).not.toHaveBeenCalled()
    expect(h.calls[1]!.content).toContain('pele_draw')
    expect(h.calls[1]!.content).not.toContain('send_message')
    expect(h.policies[0]).toContain(t('agent.toolsAllowed', { tools: 'pele_draw' }))
    expect(h.policies[0]).toContain(t('agent.bubblePolicy'))
    expect(h.prompts[0]).not.toContain('pele_draw')
    await h.dispose()
  })

  it('自定义提示词替换内置前缀，工具权限句仍由配置追加', async () => {
    const prefix = '只给结论与依据。'
    const h = await harness({ allowedTools: ['pele_draw'], promptPrefix: prefix }, [childProbe])
    expect(await h.ask('自定义前缀')).toMatchObject({ kind: 'success' })
    expect(h.policies[0]!.startsWith(prefix)).toBe(true)
    expect(h.policies[0]).not.toContain(t('agent.promptPrefix'))
    expect(h.policies[0]).toContain(t('agent.bubblePolicy'))
    expect(h.policies[0]).toContain(t('agent.toolsAllowed', { tools: 'pele_draw' }))
    expect(h.prompts[0]).toContain('自定义前缀')
    expect(h.prompts[0]).not.toContain(prefix)
    await h.dispose()
  })

  it('volatile 配置变更对下一问的子规则与执行同时生效，不把前一问规则混入问题', async () => {
    let allowed = ['pele_draw', 'send_message']
    const firstPrefix = '第一套设置指令'
    let prefix = firstPrefix
    const h = await harness({ allowedTools: { get: () => allowed }, promptPrefix: { get: () => prefix } }, [childProbe])
    expect(await h.ask('第一次问题')).toMatchObject({ kind: 'success' })
    expect(h.calls[0]!.isError).not.toBe(true)
    expect(h.policies[0]).toContain(firstPrefix)
    expect(h.policies[0]).toContain(t('agent.toolsAllowed', { tools: 'pele_draw' }))
    expect(h.prompts[0]).not.toContain(firstPrefix)

    allowed = ['send_message']
    prefix = '第二套设置指令'
    expect(await h.ask('第二次问题')).toMatchObject({ kind: 'success' })
    expect(h.calls[1]!.isError).toBe(true)
    expect(h.policies[1]).toContain(prefix)
    expect(h.policies[1]).not.toContain(firstPrefix)
    expect(h.policies[1]).toContain(t('agent.toolsDenied'))
    expect(h.prompts[1]).toContain('第二次问题')
    expect(h.prompts[1]).not.toContain(firstPrefix)
    expect(h.prompts[1]).not.toContain(prefix)
    expect(h.execute).toHaveBeenCalledOnce()
    await h.dispose()
  })

  it('白名单里写错名字不会放宽任何东西，拒绝文案如实列出配置内容', async () => {
    const h = await harness({ allowedTools: ['no_such_tool'] }, [childProbe])
    expect(await h.ask('写错名字')).toMatchObject({ kind: 'success' })
    expect(h.calls[0]!.isError).toBe(true)
    expect(h.calls[0]!.content).toContain('no_such_tool')
    expect(h.execute).not.toHaveBeenCalled()
    await h.dispose()
  })

  it('主任务的同名工具与 send_message 不受限制，配置只作用于旁问代理', async () => {
    const h = await harness({ allowedTools: [] }, [
      { name: 'pele_draw', when: 'main' },
      { name: 'send_message', args: { agent_id: 'other', message: '主任务' }, when: 'main' },
    ])
    expect(await h.ask('主任务')).toMatchObject({ kind: 'success' })
    expect(h.calls.map(call => call.isError)).toEqual([false, false])
    expect(h.execute).toHaveBeenCalledOnce()
    expect(h.sendMessage).toHaveBeenCalledOnce()
    await h.dispose()
  })
})
