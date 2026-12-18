import { createHash } from 'node:crypto'
import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-commands'
import type {} from '@deepseek-ai/dsh-subagent'
import type {} from '@deepseek-ai/dsh-session-persistence'
import type {} from '@deepseek-ai/dsh-system-prompt'
import { SessionId } from '@deepseek-ai/dsh-session'
import type {} from '@deepseek-ai/dsh-tools'
import { CLOSE_COMMAND, isSideId, JOB_ROUTE_PATH, MAX_QUESTION_LENGTH, parseRequest, questionForRequest, QUERY_COMMAND, RUN_COMMAND } from './shared'
import { SIDE_MAX_OUTPUT_TOKENS } from './limits'
import { DEFAULT_TIMEOUT_MS, SideJobs } from './server/jobs'
import { createAnswerOnlyGuard, identityOfFromContext } from './server/tool-guard'
import { readSettings } from './server/settings'
import { translate, type BtwTranslate } from './locales'
import { hideInternalCommands } from './server/command-visibility'
import { CONTEXT_INCLUSIVE_FORK_PROVIDER, OPEN_TURN_DIGEST_HEADING, buildOpenTurnDigest, createContextInclusiveForkProvider } from './server/inflight-seed'
import { resumePrivateChild } from './server/private-resume'
import { isBtwSideChild } from './server/side-child'

export const name = 'michengai-btw'
export const inject = ['commands', 'subagents', 'tools']
export { Config } from './server/settings'

interface GuardedAgent {
  ctx?: {
    tools: {
      guard(guard: ReturnType<typeof createAnswerOnlyGuard>): () => void | Promise<void>
    }
    systemPrompt?: Pick<Context['systemPrompt'], 'context' | 'getContextOrder'>
  }
}

/** 宿主代际无法判定时的告警开关：进程内只提示一次，避免每条旁问都刷日志。 */
let warnedUnknownHostGeneration = false

/** 作用域取自授权过的父会话；不接受客户端指定要恢复的子会话 ID。 */
function childForThread(parentId: string, threadId: string): ReturnType<typeof SessionId> {
  const hash = createHash('sha256').update(JSON.stringify(['michengai.btw/thread/v1', parentId, threadId])).digest('hex')
  return SessionId(`${hash.slice(0, 8)}-${hash.slice(8, 12)}-8${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`)
}

/** 用现有父会话命令绑定授权，子会话记录交由 DSH 自身持久化。 */
export function apply(ctx: Context, config?: unknown): void {
  ctx.effect(() => hideInternalCommands(ctx.commands))
  const labels = new Set<string>()
  // 配置每读一次都重新解包：设置面板改完立即对下一次旁问生效，不需要重载插件。
  const settingsNow = () => readSettings(config)
  // 保护挂在子代理自己的上下文上，随子代理释放，不借用宿主根 fiber。
  // dsh-tui 会拒绝插件激活期间的 root.effect / root.events。
  const protection = createAnswerOnlyGuard(
    labels,
    identityOfFromContext(ctx),
    () => settingsNow().allowedTools,
  )
  const releasePluginGuard = ctx.tools.guard(protection)
  // 注册上下文完整版 fork provider：让旁问种子包含主会话当前尚未完成的 step。
  // 旧宿主若不支持自定义 provider，或注册失败，则安全回退到官方 `fork`（只含已完成轮次）。
  // 0.3.0-alpha.1 起宿主移除了 `prepareContinuable()`，改由 provider 声明 `continuable: true`
  // 让 subagent 管理器自行选历史；provider 侧已同时声明两套接口，这里无需分流。
  let sideAskProviderName = 'fork'
  ctx.effect(() => {
    const subagents = ctx.subagents as unknown as {
      registerProvider?: (provider: unknown) => () => void
      getProvider?: (providerName: string) => unknown
    }
    if (typeof subagents.registerProvider !== 'function') return () => {}
    if (typeof subagents.getProvider === 'function' && subagents.getProvider(CONTEXT_INCLUSIVE_FORK_PROVIDER) !== undefined) {
      sideAskProviderName = CONTEXT_INCLUSIVE_FORK_PROVIDER
      return () => {}
    }
    try {
      const dispose = subagents.registerProvider(
        createContextInclusiveForkProvider(error => {
          ctx.logger?.warn?.(error)
        }),
      )
      sideAskProviderName = CONTEXT_INCLUSIVE_FORK_PROVIDER
      return () => {
        sideAskProviderName = 'fork'
        try { dispose?.() } catch (err) { ctx.logger?.warn?.(err) }
      }
    } catch (error) {
      ctx.logger?.warn?.(error)
      return () => {}
    }
  })
  const childEffects = new WeakMap<object, () => Promise<void>>()
  const arm = (agent: GuardedAgent, t: BtwTranslate) => {
    // child 级 guard 只是纵深防御：确定性拦截已由 ownId 预登记承担（agent.id === childId），
    // 因此 agent.ctx 尚未就绪时静默跳过不影响拦截能力；不要往这里加唯一的必要限制。
    protection.own(agent)
    if (!agent.ctx || childEffects.has(agent)) return
    const releaseGuard = agent.ctx.tools.guard(protection)
    let releasePolicy: (() => void) | undefined
    childEffects.set(agent, async () => {
      try { releasePolicy?.() } finally { await releaseGuard() }
    })
    // 固定旁问规则属于子会话自己的上下文，不是用户的话。
    // 即使从旧日志恢复或经历上下文压缩，也重新提供同一规则；由宿主比较快照、只记录变化。
    const prompt = agent.ctx.systemPrompt
    if (typeof prompt?.context !== 'function' || typeof prompt.getContextOrder !== 'function') return
    releasePolicy = prompt.context({
      name: 'michengai-btw:policy',
      order: prompt.getContextOrder('SUBAGENT_DELEGATION') + 1,
      required: true,
      interpolate: false,
      text: () => {
        const { promptPrefix, allowedTools } = settingsNow()
        return [
          promptPrefix || t('agent.promptPrefix'),
          t('agent.bubblePolicy'),
          allowedTools.length ? t('agent.toolsAllowed', { tools: allowedTools.join(', ') }) : t('agent.toolsDenied'),
        ].join('\n\n')
      },
    })
  }
  const releaseChild = async (agent: object | undefined) => {
    if (!agent) return
    const release = childEffects.get(agent)
    childEffects.delete(agent)
    await release?.()
  }
  // A BTW child can also be opened from the host's subagent list and continued
  // there. The host restores those cold children with its default `parent`
  // delivery, which posts the final answer back into the main conversation.
  // Keep BTW children caller-delivered and armed even when the host resumes them
  // directly, so only the explicit "paste into main chat" action brings text back.
  ctx.on('subagent/start', info => {
    const runtime = ctx.subagents as unknown as {
      manager?: { resident?: { get?(id: string): unknown } }
    }
    const activation = runtime.manager?.resident?.get?.(info.id) as {
      kind?: string
      provider?: string
      delivery?: string
      handle?: { agent?: GuardedAgent }
    } | undefined
    if (!activation || activation.kind !== 'local') return
    const agent = activation.handle?.agent
    if (!isBtwSideChild(activation.provider ?? info.provider, agent)) return
    if (activation.delivery !== 'caller') activation.delivery = 'caller'
    if (agent && !childEffects.has(agent)) arm(agent, translate())
  })
  const stopWatch = ctx.on('session/event', (session, event) => protection.recognize(session, event))
  const activeLabels = new Map<string, number>()
  const retainLabel = (l: string) => {
    activeLabels.set(l, (activeLabels.get(l) ?? 0) + 1)
    labels.add(l)
  }
  const releaseLabel = (l: string) => {
    const count = (activeLabels.get(l) ?? 1) - 1
    if (count <= 0) {
      activeLabels.delete(l)
      labels.delete(l)
    } else {
      activeLabels.set(l, count)
    }
  }

  let resumeScope: Context | undefined
  if (typeof ctx.inject === 'function') {
    ctx.inject(['agents', 'sessionPersistence'], scope => {
      resumeScope = scope
      return () => { if (resumeScope === scope) resumeScope = undefined }
    })
  }

  const jobs = new SideJobs(async request => {
    const t = translate(request.locale)
    const parentAgent = request.context as Agent | undefined
    const parentId = parentAgent?.session?.header?.id
    const parentMaxTokens = parentAgent?.options?.maxTokens
    const maxTokens = typeof parentMaxTokens === 'number' && parentMaxTokens > 0
      ? Math.min(SIDE_MAX_OUTPUT_TOKENS, parentMaxTokens)
      : SIDE_MAX_OUTPUT_TOKENS
    const childId = request.thread ? childForThread(request.scope, request.thread.id) : SessionId(globalThis.crypto.randomUUID())
    if (request.thread) {
      const scope = resumeScope
      if (!scope || !parentId || parentId !== request.scope || parentAgent?.session.header.origin === 'subagent') {
        throw new Error(t('error.threadUnavailable'))
      }
      const stored = await scope.sessionPersistence.stat(childId, { signal: request.signal })
      request.signal.throwIfAborted()
      if (stored) {
        if (stored.header.id !== childId || stored.header.origin !== 'subagent' || stored.header.parentSession !== parentId
          || (stored.formatStatus && stored.formatStatus !== 'current')) throw new Error(t('error.threadUnavailable'))
        // 恢复的是已经登记的同一个子会话，不进入宿管的 parent-delivery 恢复路径。
        const releaseId = protection.ownId(childId)
        let childAgent: Agent | undefined
        const release = async () => {
          try { await releaseChild(childAgent) }
          finally { releaseId() }
        }
        try {
          const run = await resumePrivateChild(scope, {
            childId, parentId, maxTokens, signal: request.signal,
            question: request.thread.question,
            protect(agent) { childAgent = agent; arm(agent, t) },
          })
          return { result: run.result, async dispose() { await run.dispose(); await release() } }
        } catch (error) {
          await release()
          if (request.signal.aborted) throw error
          ctx.logger?.warn?.(error)
          throw new Error(t('error.threadUnavailable'))
        }
      }
      if (request.thread.resume) throw new Error(t('error.threadUnavailable'))
    }

    // >=0.2.2-rc.1 宿主统一使用 startActivation 激活子代理。
    // 优先使用上下文完整版 provider（包含进行中的 step）；宿主不支持时回退官方 `fork`。
    const providerName = sideAskProviderName
    const provider = ctx.subagents.getProvider(providerName)
    if (!provider?.inheritsParentContext) {
      throw new Error(t('error.provider'))
    }
    const label = t('agent.name')
    retainLabel(label)
    const subagents = ctx.subagents as unknown as {
      rootOf?: (caller: Agent) => Agent
      startActivation?: (spec:
        | {
          provider: string
          label: string
          childId: ReturnType<typeof SessionId>
          parent: Agent
          prompt: readonly { type: string; text: string }[]
          agentOptions?: { maxTokens?: number }
          signal: AbortSignal
          delivery: 'caller'
        }
        | {
          provider: string
          label: string
          childId: ReturnType<typeof SessionId>
          request: { parent: Agent; prompt: readonly { type: string; text: string }[]; agentOptions?: { maxTokens?: number } }
          signal: AbortSignal
          delivery: 'caller'
        }
      ) => Promise<{ result: Promise<{ stopReason: string; output: readonly { type: string; text?: string }[] }>; dispose(): Promise<void> }>
    }
    // DSH 0.2.2-rc.2 扁平激活契约探测依据：
    // 官方在 0.2.2-rc.2 随 subagent 协作树与命名机制重构，将 startActivation 的 spec 改为扁平结构并移除了 spec.request。
    // 在已验证宿主矩阵中，rootOf 与扁平 spec 均且仅在 0.2.2-rc.2+ 同时出现，故以 rootOf 作为扁平启动的代际分流依据。
    const isFlatActivation = typeof subagents.rootOf === 'function'

    // 宿主代际探测：官方 fork provider 声明 `continuable` 即由 subagent 管理器自己选历史
    // （0.3.0-alpha.1+，只 fork 到最后一个 turn/end）。此时进行中的轮次进不了种子，
    // 只能作为只读参考文本随提问注入，旁问才看得到「主会话现在在做什么」。
    // 老宿主走 provider 自返 seed，不注入（否则同一轮内容会出现两次）。
    const hostFork = (ctx.subagents.getProvider?.('fork') ?? undefined) as { continuable?: boolean } | undefined
    const hostSelectsHistory = hostFork?.continuable === true
    // 官方 `fork` provider 整个缺失时无法判断代际（例如某代宿主改名或裁剪了它）：
    // 保守按「老宿主」处理，但把渲染结果作为探测信号，命中一次就提示一次，
    // 避免某天静默退化成「旁问看不到进行中的轮次」却毫无线索。
    const openTurnDigest = hostSelectsHistory || hostFork === undefined ? buildOpenTurnDigest(parentAgent) : ''
    if (hostFork === undefined && openTurnDigest !== '' && !warnedUnknownHostGeneration) {
      warnedUnknownHostGeneration = true
      ctx.logger?.warn?.('btw: the host exposes no `fork` subagent provider, so the host generation cannot be detected; the in-flight turn of the main conversation is omitted from side questions')
    }
    const openTurnBlock = hostSelectsHistory && openTurnDigest !== ''
      ? `${OPEN_TURN_DIGEST_HEADING}\n${openTurnDigest}`
      : ''
    const promptText = openTurnBlock !== '' ? `${openTurnBlock}\n\n${request.question}` : request.question

    if (typeof subagents.startActivation !== 'function') {
      releaseLabel(label)
      throw new Error(t('error.provider'))
    }

    const releaseChildId = protection.ownId(childId)
    const releaseStart = () => { releaseChildId(); releaseLabel(label) }
    let childAgent: object | undefined
    try {
      const stopCreated = ctx.on('agent/created', ({ agent }) => {
        if (agent.id !== childId) return undefined
        childAgent = agent
        // 只向这个子会话贡献运行时规则；系统提示、工具定义和已继承历史不变。
        arm(agent, t)
        // Forks can copy the parent's parked queue. The new BTW child must start
        // only the explicitly submitted side question, without touching the parent.
        if (request.thread) agent.inbox.clear()
        return undefined
      })
      const inputs = { parent: parentAgent as Agent, prompt: [{ type: 'text', text: promptText }], agentOptions: { maxTokens } }
      const spec = { provider: providerName, label, childId, signal: request.signal, delivery: 'caller' as const }
      let activation
      try {
        activation = await subagents.startActivation(isFlatActivation ? { ...spec, ...inputs } : { ...spec, request: inputs })
      } finally {
        stopCreated()
      }
      // 结果落地即释放预登记 id：dispose 可能因 cleanup 超时未被调用，
      // 释放放在两处（此处与 dispose）保证 ownedIds 不会只增不减；重复释放无副作用。
      void activation.result.then(() => releaseChildId(), () => releaseChildId())
      return {
        result: activation.result,
        dispose: async () => {
          try { await activation.dispose() }
          finally {
            try { await releaseChild(childAgent) }
            finally { releaseStart() }
          }
        },
      }
    } catch (error) {
      try { await releaseChild(childAgent) } finally { releaseStart() }
      throw error
    }
  }, DEFAULT_TIMEOUT_MS, {
    onError: error => ctx.logger.warn(error),
    onIdle: async () => { stopWatch(); await releasePluginGuard() },
  })
  ctx.effect(() => () => jobs.dispose())

  ctx.effect(() => ctx.commands.register({
    name: 'btw',
    description: translate()('command.description'),
    input: { hint: translate()('command.hint') },
    recordInput: false,
    handler: invocation => {
      const question = invocation.rawInput.trim()
      if (!question) return { kind: 'error', text: translate()('error.empty') }
      if (question.length > MAX_QUESTION_LENGTH) return { kind: 'error', text: translate()('error.length') }
      const sessionId = invocation.agent.session.header.id
      const id = globalThis.crypto.randomUUID()
      const task = jobs.ask(sessionId, id, questionForRequest({ question, locale: 'zh' }), invocation.signal, invocation.agent)
      if (invocation.signal) {
        const onAbort = () => {
          void jobs.close(sessionId, id)
        }
        invocation.signal.addEventListener('abort', onAbort, { once: true })
        void task.finally(() => {
          invocation.signal?.removeEventListener('abort', onAbort)
        })
      }
      return task
    },
  }))
  ctx.effect(() => ctx.commands.register({
    name: RUN_COMMAND,
    description: translate()('command.internalRun'),
    recordInput: false,
    handler: invocation => {
      try {
        const request = parseRequest(invocation.rawInput)
        return jobs.ask(invocation.agent.session.header.id, request.id, questionForRequest(request), invocation.signal, invocation.agent, request.locale,
          request.threadId === undefined ? undefined : { id: request.threadId, resume: request.resume === true, question: request.question })
      } catch (error) { return { kind: 'error', text: error instanceof Error ? error.message : translate()('error.request') } }
    },
  }))
  ctx.effect(() => ctx.commands.register({
    name: CLOSE_COMMAND,
    description: translate()('command.internalClose'),
    recordInput: false,
    handler: invocation => {
      const id = invocation.rawInput.trim()
      if (!isSideId(id)) return { kind: 'error', text: translate()('error.id') }
      return jobs.close(invocation.agent.session.header.id, id)
    },
  }))
  ctx.effect(() => ctx.commands.register({
    name: QUERY_COMMAND,
    description: translate()('command.internalQuery'),
    recordInput: false,
    handler: invocation => {
      const id = invocation.rawInput.trim()
      if (!isSideId(id)) return { kind: 'error', text: translate()('error.id') }
      const status = jobs.query(invocation.agent.session.header.id, id)
      return { kind: 'success', text: JSON.stringify(status) }
    },
  }))

  const registerConnectionFetch = (connection: unknown, scope: Context) => {
    const conn = connection as { fetch?: { register: (route: unknown) => () => void } } | undefined
    if (conn?.fetch) {
      scope.effect(() => conn.fetch!.register({
        path: JOB_ROUTE_PATH,
        methods: ['GET'],
        requestBody: 'buffered',
        fetch: async (request: Request) => {
          const url = new URL(request.url)
          const session = url.searchParams.get('session')
          const id = url.searchParams.get('id')
          if (!session || !id) return new Response(JSON.stringify({ error: 'missing session or id' }), { status: 400, headers: { 'Content-Type': 'application/json' } })
          const status = jobs.query(session, id)
          return new Response(JSON.stringify(status), { status: 200, headers: { 'Content-Type': 'application/json' } })
        },
      }))
    }
  }

  if (typeof ctx.inject === 'function') {
    ctx.inject(['connection'], scope => registerConnectionFetch(scope.get('connection'), scope))
  } else {
    registerConnectionFetch(ctx.get('connection'), ctx)
  }
}
