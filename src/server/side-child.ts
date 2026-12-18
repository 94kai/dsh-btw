import { LOCALE_DICTIONARIES } from '../locales'
import { CONTEXT_INCLUSIVE_FORK_PROVIDER } from './inflight-seed'

interface SessionEventLike {
  readonly type: string
  readonly data?: unknown
}

interface SideChildAgentLike {
  readonly session?: {
    readonly header?: { readonly origin?: string }
    ownEvents?(): readonly SessionEventLike[]
    inheritedEventCount?: number
    snapshotEvents?(from?: number): readonly SessionEventLike[]
  }
}

interface SideDescriptor {
  readonly provider?: unknown
  readonly label?: unknown
}

/** Every localized label BTW has used for its child, needed for old `fork`-provider children. */
const SIDE_CHILD_LABELS = new Set<string>(
  Object.values(LOCALE_DICTIONARIES).map(dictionary => dictionary['agent.name']).filter(Boolean),
)

function ownEventsOf(session: SideChildAgentLike['session']): readonly SessionEventLike[] {
  if (!session) return []
  try {
    if (typeof session.ownEvents === 'function') return session.ownEvents()
    if (typeof session.inheritedEventCount === 'number' && typeof session.snapshotEvents === 'function') {
      return session.snapshotEvents(session.inheritedEventCount)
    }
  } catch {
    // A torn-down or unsupported Session must never break the host's subagent lifecycle.
  }
  return []
}

/**
 * The descriptor belongs to the child's own log; inherited descriptors must not
 * identify a normal child as a BTW side conversation.
 */
function descriptorOf(agent: SideChildAgentLike | undefined): SideDescriptor | undefined {
  const event = ownEventsOf(agent?.session).find(item => item.type === 'subagent/descriptor')
  if (!event || typeof event.data !== 'object' || event.data === null) return undefined
  return event.data as SideDescriptor
}

/**
 * Whether this subagent activation is a BTW side conversation. New children use
 * BTW's dedicated fork provider; old children fall back to `fork` with BTW's
 * localized label. Other subagents (including ordinary `fork` ones) stay untouched.
 */
export function isBtwSideChild(provider: unknown, agent?: unknown): boolean {
  if (provider === CONTEXT_INCLUSIVE_FORK_PROVIDER) return true
  const sideAgent = agent as SideChildAgentLike | undefined
  if (sideAgent?.session?.header?.origin !== 'subagent') return false
  const descriptor = descriptorOf(sideAgent)
  if (descriptor?.provider === CONTEXT_INCLUSIVE_FORK_PROVIDER) return true
  return provider !== undefined
    && descriptor?.provider === 'fork'
    && typeof descriptor.label === 'string'
    && SIDE_CHILD_LABELS.has(descriptor.label)
}
