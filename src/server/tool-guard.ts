export interface SessionEventLike {
  readonly type: string
  readonly data?: unknown
}

export interface SessionIdentityHint {
  snapshotEvents?(): readonly SessionEventLike[]
}

export interface AgentIdentity {
  id?: string
  session?: {
    id?: string
    header?: { id?: string }
    snapshotEvents?(): readonly SessionEventLike[]
  } | object
}

export interface SubagentIdentityHint {
  readonly label?: string
}

export type IdentityOf = (session: object) => SubagentIdentityHint | null | undefined

export interface AnswerOnlyGuard {
  (execution: { agent?: AgentIdentity; name?: string; arguments?: unknown }): string | undefined
  own(agent: object): void
  ownId(id: string): () => void
  recognize(session: object, event: SessionEventLike): void
}

const DENY = 'BTW 不允许调用 send_message。 / BTW does not allow send_message.'
const BLOCKED_TOOL = 'send_message'

/**
 * 工具被拒绝时的文案。
 *
 * 默认（白名单为空）只禁 `send_message`，其余工具全部放行；
 * 白名单非空时只放行白名单里的工具。
 */
function denyFor(allowed: readonly string[]): string {
  if (allowed.length === 0) return DENY
  const list = allowed.join(', ')
  return `BTW 仅允许文字回答与白名单工具（${list}），其余工具一律禁止。 / BTW allows text responses plus the whitelisted tools (${list}); every other tool call is rejected.`
}

/**
 * 工具白名单的读取函数。
 *
 * 用 getter 而不是快照：配置项在设置面板里是可写的，用户在面板里改完就应在下一次
 * 旁问里生效，不需要重载插件。返回空数组表示「不按白名单限制工具」
 * （`send_message` 始终禁用）。
 */
export type AllowedToolsOf = () => readonly string[]

function descriptorLabel(data: unknown): string | undefined {
  if (typeof data !== 'object' || data === null || !('label' in data) || typeof data.label !== 'string') return undefined
  return data.label
}

/** 有 sessionProjections 时优先读 subagent；投影未返回合法标签时回退同步快照事件。 */
function lastDescriptorLabel(session: object | undefined, identityOf?: IdentityOf): string | undefined {
  if (!session) return undefined
  if (identityOf) {
    const identity = identityOf(session)
    if (typeof identity?.label === 'string') return identity.label
  }
  const events = (session as SessionIdentityHint).snapshotEvents
  if (typeof events !== 'function') return undefined
  // 回退路径对每个「投影为 null」的会话都会执行（含主会话每次工具调用）：
  // 快照读取抛错时按既有 fail-open 语义放行，不让异常冒进工具执行链。
  try { return descriptorLabel(events().findLast(item => item.type === 'subagent/descriptor')?.data) }
  catch { return undefined }
}

/** 官方替换同步事件扫描：ctx.sessionProjections.snapshot(session, ['subagent']).values.subagent */
export function identityOfFromContext(ctx: { get(name: string): unknown }): IdentityOf | undefined {
  try {
    const projections = ctx.get('sessionProjections') as { snapshot?(session: object, keys: readonly ['subagent']): { values?: { subagent?: SubagentIdentityHint | null } } } | undefined
    const snapshot = projections?.snapshot
    if (typeof snapshot !== 'function') return undefined
    return session => {
      try { return snapshot(session, ['subagent']).values?.subagent ?? null }
      catch { return null }
    }
  } catch { return undefined }
}

/**
 * 拦截已认领的旁问代理的工具执行：
 * - 默认放行除 `send_message` 外的全部工具；
 * - 配置了白名单时只放行白名单中的工具。
 * 不改变继承的工具定义。
 */
export function createAnswerOnlyGuard(
  labels: ReadonlySet<string>,
  identityOf?: IdentityOf,
  allowedTools: AllowedToolsOf = () => [],
): AnswerOnlyGuard {
  const allowedNow = (): string[] => {
    const names = allowedTools()
    if (!Array.isArray(names)) return []
    // 即使白名单来源未净化，拒绝文案也不能把硬禁工具列为可用。
    return names.filter(name => typeof name === 'string' && name.length > 0 && name.trim() !== BLOCKED_TOOL)
  }

  const owned = new WeakSet<object>()
  const ownedIds = new Set<string>()
  const claim = (value: object | undefined) => {
    if (value && typeof value === 'object') owned.add(value)
  }
  const claimAgent = (agent: object | undefined) => {
    if (!agent) return
    claim(agent)
    if (typeof agent === 'object' && 'session' in agent) {
      claim((agent as { session?: object }).session)
    }
  }
  const isOwnedId = (agent: AgentIdentity): boolean => {
    if (ownedIds.size === 0) return false
    if (typeof agent.id === 'string' && ownedIds.has(agent.id)) return true
    const session = agent.session as { id?: unknown; header?: { id?: unknown } } | undefined
    if (session && typeof session === 'object') {
      if (typeof session.id === 'string' && ownedIds.has(session.id)) return true
      if (typeof session.header?.id === 'string' && ownedIds.has(session.header.id)) return true
    }
    return false
  }

  const guard: AnswerOnlyGuard = ({ agent, name }) => {
    if (!agent) return undefined
    if (!isOwnedId(agent) && !owned.has(agent) && (agent.session === undefined || !owned.has(agent.session))) {
      const label = lastDescriptorLabel(agent.session, identityOf)
      if (!label || !labels.has(label)) return undefined
      claimAgent(agent)
    }
    const allowed = allowedNow()
    const permitted = name !== BLOCKED_TOOL && (allowed.length === 0 || (name !== undefined && allowed.includes(name)))
    return permitted ? undefined : denyFor(allowed)
  }
  guard.own = agent => { claimAgent(agent) }
  guard.ownId = id => {
    ownedIds.add(id)
    return () => { ownedIds.delete(id) }
  }
  guard.recognize = (session, event) => {
    if (event.type !== 'subagent/descriptor') return
    const label = descriptorLabel(event.data)
    if (label && labels.has(label)) claim(session)
  }
  return guard
}
