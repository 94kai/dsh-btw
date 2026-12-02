import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { SessionEvent, SessionId, UserMessage } from '@deepseek-ai/dsh-session'
import * as subagents from '@deepseek-ai/dsh-subagent'
import { SIDE_MAX_OUTPUT_TOKENS } from '../limits'
import { CONTEXT_INCLUSIVE_FORK_PROVIDER } from './inflight-seed'
import type { ChildResult, ChildRun } from './jobs'

interface PrivateResumeOptions {
  childId: SessionId
  parentId: SessionId
  /** The user's exact continuation text; restrictions are registered by protect(). */
  question: string
  maxTokens: number
  signal: AbortSignal
  protect(agent: Agent): void
}

type Outcome = { result: ChildResult } | { error: unknown }

const unexpectedInput = () => new Error('The side conversation has another pending input')

function assertEmptyInbox(agent: Agent): void {
  const inbox = agent.inbox
  if (!Array.isArray(inbox?.nextTurn) || !Array.isArray(inbox?.nextStep)) {
    throw new Error('This host cannot verify the side conversation inbox')
  }
  if (inbox.nextTurn.length !== 0 || inbox.nextStep.length !== 0) throw unexpectedInput()
}

function savedPreset(events: readonly SessionEvent[], fallback: string | undefined): string | undefined {
  // This optional event is declared by the Host's preset registry; its
  // presence doesn't require making that registry a hard plugin dependency.
  const event = events.findLast(event => (event.type as string) === 'agent-preset/selected')
  if (event === undefined) return fallback
  const value = (event.data as { agentPreset?: unknown }).agentPreset
  if (typeof value !== 'string' || !value) throw new Error('The saved side conversation has an invalid preset')
  return value
}

/**
 * Own the original child for exactly one private turn. The caller must already
 * have authorized the exact parent/child pair. Never adopt a live Agent or use
 * managed delivery: the latter can post the answer back into the parent.
 */
export async function resumePrivateChild(ctx: Context, options: PrivateResumeOptions): Promise<ChildRun> {
  const { childId, parentId, question, maxTokens, signal, protect } = options
  signal.throwIfAborted()
  const agents = ctx.get('agents')
  if (typeof agents?.resume !== 'function'
    || typeof subagents.foldSubagentDescriptor !== 'function'
    || typeof subagents.applyChildComposition !== 'function') {
    throw new Error('This host does not support private side conversation continuation')
  }
  if (!Number.isSafeInteger(maxTokens) || maxTokens <= 0) throw new Error('Invalid side conversation output limit')
  if (agents.get(childId) !== undefined) throw new Error('The side conversation is already running')

  const input: UserMessage = {
    id: globalThis.crypto.randomUUID() as UserMessage['id'],
    role: 'user',
    source: { kind: 'user' },
    content: [{ type: 'text', text: question }],
  }
  let prepared: Agent | undefined
  let fromSeq: number | undefined
  let turn: number | undefined
  let claimed = false
  let admitted = false
  let output: ChildResult['output'] = []
  let startupInterference = false
  let stopping = false
  let finish: ((outcome: Outcome) => Promise<void>) | undefined
  const failInput = (): void => {
    if (finish === undefined) startupInterference = true
    else void finish({ error: unexpectedInput() })
  }

  const handle = await agents.resume({
    resumeSessionId: childId,
    agentOptions: { maxTokens: Math.min(maxTokens, SIDE_MAX_OUTPUT_TOKENS) },
    signal,
    async setup(childCtx, agent) {
      signal.throwIfAborted()
      const { session } = agent
      const { header } = session
      if (agent.id !== childId || header.id !== childId
        || header.parentSession !== parentId || header.origin !== 'subagent') {
        throw new Error('The saved side conversation does not belong to this session')
      }
      // A BTW fork can itself have a subagent in its inherited prefix. Never
      // trust an inherited descriptor to identify or compose the actual child.
      const ownEvents = typeof session.ownEvents === 'function' ? session.ownEvents()
        : Number.isSafeInteger(session.inheritedEventCount) && session.inheritedEventCount >= 0
          ? session.snapshotEvents(session.inheritedEventCount) : []
      const descriptor = subagents.foldSubagentDescriptor(ownEvents)
      if (descriptor?.mode !== 'continuable'
        || (descriptor.provider !== CONTEXT_INCLUSIVE_FORK_PROVIDER && descriptor.provider !== 'fork')) {
        throw new Error('The saved side conversation is not a continuable BTW child')
      }
      // On the supported Host the interrupted claim has already been restored.
      // Reject here, before publication: factory rollback preserves this inbox.
      assertEmptyInbox(agent)
      protect(agent)

      childCtx.on('agent/pre-step', ({ agent: subject, turn: proposed, step, messages }, next) => {
        if (subject !== agent) return next()
        const valid = !stopping && turn === proposed && (step === 1
          ? messages.length === 1 && messages[0]?.id === input.id
          : admitted && messages.every(message => message.source.kind === 'tool-registry'))
        if (valid) return next()
        failInput()
        return Promise.resolve({ kind: 'reject' })
      }, { prepend: true })

      childCtx.on('agent/inbox/claimed', ({ agent: subject, message, turn: claimedTurn }) => {
        if (subject === agent && message.id === input.id && turn === claimedTurn) claimed = true
      })
      childCtx.on('session/event', (subject, event) => {
        if (stopping || subject !== session || fromSeq === undefined || event.seq < fromSeq) return
        switch (event.type) {
          case 'turn/start':
            if (turn === undefined) turn = event.data.turn
            else failInput()
            break
          case 'agent/inbox/spliced':
            if (event.data.inserted.some(message => message.id !== input.id
              && !(event.data.target === 'next-step' && admitted && message.source.kind === 'tool-registry'))) failInput()
            break
          case 'user/message':
            if (turn !== undefined && event.data.id === input.id && event.surfaceOp === 'append') admitted = true
            break
          case 'assistant/message':
            if (admitted && event.data.turn === turn && event.data.message.content.length !== 0) {
              output = event.data.message.content
            }
            break
          case 'turn/end': {
            if (event.data.turn !== turn) break
            const stopReason = event.data.reason.kind
            // A blocked or failed pre-step can consume our identified claim
            // without admitting a user/message or making a model request.
            if (admitted || (claimed && stopReason !== 'completed')) {
              void finish?.({ result: { stopReason, output } })
            } else failInput()
            break
          }
        }
      })

      const agentPreset = savedPreset(ownEvents, header.agentPreset)
      // rc.1's helper requires a live scope even when the log has no preset.
      // Use this fresh child's (unbound) scope, not the possibly changed main Agent.
      const legacyScope = typeof ctx.get('subagents')?.rootOf !== 'function' ? agent : undefined
      await subagents.applyChildComposition(childCtx, legacyScope, {
        agentPreset,
        persona: descriptor.persona,
        toolFilter: descriptor.toolFilter,
      })
      signal.throwIfAborted()
      // The Agent projects the original model and permission events. Do not
      // replace them with the parent's current policy or provider/model.
      if (typeof agent.model?.current !== 'function') throw new Error('This host cannot restore the side conversation model')
      if (agent.model.current() === undefined) {
        if (!descriptor.agentProvider || !descriptor.agentModel) throw new Error('The saved side conversation has no model')
        agent.model.select({
          provider: descriptor.agentProvider,
          model: descriptor.agentModel,
          ...(descriptor.agentReasoningEffort === undefined ? {} : { reasoningEffort: descriptor.agentReasoningEffort }),
        })
      }
      assertEmptyInbox(agent)
      // Other creation listeners run before the factory releases queued wakes.
      // If one put input here, fail while setup rollback can still preserve it.
      childCtx.on('agent/created', ({ agent: subject }) => {
        if (subject === agent) assertEmptyInbox(agent)
        return undefined
      })
      prepared = agent
    },
  })

  let resolveResult!: (answer: ChildResult) => void
  let rejectResult!: (error: unknown) => void
  const result = new Promise<ChildResult>((resolve, reject) => {
    resolveResult = resolve
    rejectResult = reject
  })
  // Cleanup can start synchronously from a post-commit event before the caller
  // receives the run, including on a followup() that fails during startup.
  void result.catch(() => undefined)
  let closing: Promise<void> | undefined
  const onAbort = (): void => { void stop({ error: signal.reason }) }
  const stop = (outcome: Outcome): Promise<void> => {
    if (closing !== undefined) return closing
    stopping = true
    signal.removeEventListener('abort', onAbort)
    // Inbox cleanup itself appends events, so never call dispose inside the
    // Session's synchronous append publication. This microtask runs before
    // the driver's next turn, then waits for its drain and the writer close.
    closing = Promise.resolve().then(() => handle.dispose())
    void closing.then(() => {
      if ('result' in outcome) resolveResult(outcome.result)
      else rejectResult(outcome.error)
    }, rejectResult)
    return closing
  }
  finish = stop

  try {
    const { agent } = handle
    signal.throwIfAborted()
    if (agent !== prepared || typeof agent.followup !== 'function' || typeof agent.whenIdle !== 'function') {
      throw new Error('This host did not initialize the restored side conversation')
    }
    if (startupInterference || agent.status !== 'idle') throw unexpectedInput()
    assertEmptyInbox(agent)
    signal.addEventListener('abort', onAbort, { once: true })
    fromSeq = agent.session.seq
    agent.followup(input)
    // Quiescence is only a failure backstop, never evidence of a result.
    void agent.whenIdle().then(() => {
      void stop({ error: new Error('The side conversation ended without settling this question') })
    }, error => { void stop({ error }) })
    return {
      result,
      dispose: () => stop({ error: new Error('The side conversation was stopped') }),
    }
  } catch (error) {
    await stop({ error })
    throw error
  }
}
