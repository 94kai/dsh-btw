import { boundHistory, MAX_QUESTION_LENGTH, MAX_REFERENCE_LENGTH, type SideResult, type SideTurn } from '../shared'
import { translate, type BtwTranslate } from '../locales'

export const MAX_BUBBLES_PER_SESSION = 20
export const MAX_THREAD_TURNS = 50
export const MAX_BUBBLE_TITLE_LENGTH = 120
const MAX_THREAD_LENGTH = 1_000_000
const MAX_IN_FLIGHT = 8
const CLEANUP_WAIT_MS = 5_000

/** 局域网明文 HTTP 等非安全上下文不暴露 crypto.randomUUID，getRandomValues 不受该限制。 */
function newRequestId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export interface Bubble {
  /** 窗口标识跨轮稳定，不是追问的传输标识。 */
  id: string
  sessionId: string
  /** 用户手动设置的窗口标题；缺省时显示问题文本。 */
  title?: string
  question: string
  reference?: string
  /** 仅此窗、当前轮之前已成功的问答原文。当前轮在 question / answer 中。 */
  history?: readonly SideTurn[]
  /** 窗口已有成功的原生子会话回答；旧缓存无此标记，首次追问可补种历史。 */
  nativeThread?: true
  /** 当前轮成功后才写入。关闭失败时仍可贴回；主动停止的轮次不计入记录。 */
  answer: string
  phase: 'answering' | 'done' | 'error' | 'closing'
  error?: string
  closeFailed?: boolean
  /** 正在停止追问（或停止失败待重试），确认后保留 history，而非关闭整个窗。 */
  stopping?: boolean
  /** 最近一次保留下来的成功回答时间。追问准入、失败或回退不更新。 */
  lastAnsweredAt?: number
}

export function completedTurns({ history = [], question, answer, phase, stopping, closeFailed, lastAnsweredAt }: Bubble): readonly SideTurn[] {
  const retained = lastAnsweredAt !== undefined && (phase === 'closing' || closeFailed)
  return !stopping && (phase === 'done' || retained) && question.trim() && answer.trim()
    ? [...history, { question, answer }] : history
}

export interface SideThread {
  threadId: string
  resume?: true
  history?: readonly SideTurn[]
}
export interface SideTransport {
  run(session: string, id: string, question: string, signal: AbortSignal, reference?: string, thread?: SideThread): Promise<SideResult>
  close(session: string, id: string): Promise<SideResult>
}

/** 宿主在进入 handler 前明确拒绝启动；没有后台任务需要清理。 */
export class SideRequestNotStartedError extends Error {}

interface Round {
  readonly requestId: string
  readonly controller: AbortController
  end: 'pending' | 'settled' | 'not-started' | 'aborted'
  cleanup?: Promise<void> // 同一请求确认收尾；失败可重试，未决/已成功时复用
  admission?: { cancelled: boolean }
  closing?: Promise<void>
  closeFenced?: boolean
}

const messageOf = (error: unknown): string => error instanceof Error ? error.message : String(error)

/** 限制准入等待，不撤销仍可能在服务端执行的清理。超时后不得替用户重提。 */
async function waitForCleanup(operation: Promise<void>, onTimeout: () => string): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([operation, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(onTimeout())), CLEANUP_WAIT_MS)
    })])
  } finally { clearTimeout(timer) }
}

/** 可显示的问答与临时的请求身份分开：迟到的传输只可更新其所属的当前轮。 */
export class BubbleStore {
  private snapshot: readonly Bubble[]
  private readonly listeners = new Set<() => void>()
  private readonly drafts = new Map<string, string>()
  private readonly rounds = new Map<string, Round>() // Bubble.id → 当前轮（包括已返回但尚可关闭的请求）
  private readonly inFlight = new Set<Round>()
  private readonly admitting = new Set<string>()
  private disposed = false

  /** initial 来自外层已校验的已完成快照；不恢复在途状态，也不重放启动或关闭命令。 */
  constructor(private readonly transport: SideTransport, private readonly t: BtwTranslate = translate(), initial: readonly Bubble[] = []) {
    this.snapshot = initial.filter(item => item.phase === 'done' && !item.closeFailed)
  }
  getSnapshot = (): readonly Bubble[] => this.snapshot
  subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => this.listeners.delete(listener) }
  getDraft = (id: string): string | undefined => this.drafts.get(id)
  setDraft = (id: string, text: string | undefined): void => {
    if (text === undefined) this.drafts.delete(id)
    else if (!this.disposed && this.snapshot.some(item => item.id === id)) this.drafts.set(id, text)
  }

  /** 只改窗口标题，不影响问答、历史或远端线程。 */
  rename(id: string, title: string | undefined): void {
    const item = this.snapshot.find(bubble => bubble.id === id)
    if (!item) return
    const normalized = title === undefined ? undefined : title.trim().slice(0, MAX_BUBBLE_TITLE_LENGTH) || undefined
    if (normalized === item.title) return
    this.publish(this.snapshot.map(bubble => {
      if (bubble.id !== id) return bubble
      const next = { ...bubble }
      if (normalized === undefined) delete next.title
      else next.title = normalized
      return next
    }))
  }

  private validateQuestion(question: string): void {
    if (this.disposed) throw new Error(this.t('error.stopped'))
    if (!question.trim()) throw new Error(this.t('error.empty'))
    if (question.length > MAX_QUESTION_LENGTH) throw new Error(this.t('error.length'))
  }

  private checkCapacity(): void {
    if (this.inFlight.size >= MAX_IN_FLIGHT) throw new Error(this.t('error.capacity'))
  }

  /** 返回已接收请求的标识；满额先等待旧气泡关闭，失败时拒绝且不发送新问题。 */
  async ask(sessionId: string, question: string, reference?: string): Promise<string> {
    this.validateQuestion(question)
    if (reference !== undefined && (!reference.trim() || reference.length > MAX_REFERENCE_LENGTH)) throw new Error(this.t('error.reference'))
    if (this.admitting.has(sessionId)) throw new Error(this.t('error.bubbleCapacity'))
    this.checkCapacity()
    const sessionBubbles = this.snapshot.filter(item => item.sessionId === sessionId)
    if (sessionBubbles.length >= MAX_BUBBLES_PER_SESSION) {
      const oldest = sessionBubbles.find(item => item.phase !== 'answering' && item.phase !== 'closing' && !item.closeFailed && !this.rounds.get(item.id)?.admission)
      if (!oldest) throw new Error(this.t('error.bubbleCapacity'))
      this.admitting.add(sessionId)
      try {
        // 先确认关闭再接收；传输挂起时有界返回，后续关闭仍由原 Promise 接管。
        await waitForCleanup(this.close(oldest.id), () => this.t('error.bubbleCapacity'))
      } finally { this.admitting.delete(sessionId) }
    }
    if (this.disposed) throw new Error(this.t('error.stopped'))
    if (this.snapshot.filter(item => item.sessionId === sessionId).length >= MAX_BUBBLES_PER_SESSION) throw new Error(this.t('error.bubbleCapacity'))
    const id = newRequestId()
    this.startRound({ id, sessionId, question, ...(reference === undefined ? {} : { reference }), answer: '', phase: 'answering' }, id)
    return id
  }

  /** 接收后立即返回稳定的气泡标识；准入失败不改变已显示内容。 */
  async followUp(bubbleId: string, question: string): Promise<string> {
    this.validateQuestion(question)
    const item = this.snapshot.find(bubble => bubble.id === bubbleId)
    const previous = this.rounds.get(bubbleId)
    if (!item || item.closeFailed || previous?.admission || previous?.closing || (item.phase !== 'done' && item.phase !== 'error')) throw new Error(this.t('error.duplicate'))
    const history = completedTurns(item)
    // 不截断用户正在看的问答。到达窗口上限只拒绝开启下一轮，本轮答案始终可完整阅读/复制。
    if (history.length >= MAX_THREAD_TURNS || history.reduce((n, turn) => n + turn.question.length + turn.answer.length, 0) >= MAX_THREAD_LENGTH) {
      throw new Error(this.t('error.threadCapacity'))
    }
    this.checkCapacity()
    const ticket = { cancelled: false }
    try {
      if (previous && previous.end !== 'not-started') {
        // 本地返回成功甚至中断，都不能证明宿主的旧任务已经释放。先确认，再替换它唯一的请求身份。
        previous.admission = ticket
        const cleanupError = (detail: string) => this.t('error.followUpCleanup', { detail }).trim()
        await waitForCleanup(this.confirmCleanup(item.sessionId, previous).catch(error => {
          throw new Error(cleanupError(` ${messageOf(error)}`))
        }), () => cleanupError(''))
        if (this.disposed) throw new Error(this.t('error.stopped'))
        if (ticket.cancelled || this.rounds.get(bubbleId) !== previous) throw new Error(this.t('error.cancelled'))
      }
      this.startRound({ ...item, question, answer: '', phase: 'answering', error: undefined, closeFailed: undefined, history }, newRequestId(), item)
      return bubbleId
    } finally { if (previous?.admission === ticket) previous.admission = undefined }
  }

  private startRound(item: Bubble, requestId: string, previous?: Bubble): void {
    this.checkCapacity() // ask 可能刚等待过旧窗关闭；追问与首问共用这份额度。
    const thread: SideThread = { threadId: item.id }
    if (item.nativeThread) thread.resume = true
    else if (item.history?.length) {
      const history = boundHistory(item.history)
      if (history.length) thread.history = history
    }
    const round: Round = { requestId, controller: new AbortController(), end: 'pending' }
    this.rounds.set(item.id, round)
    this.inFlight.add(round)
    void this.runRound(item, round, thread)
    this.publish(previous ? this.snapshot.map(bubble => bubble === previous ? item : bubble) : [...this.snapshot, item])
  }

  private async runRound({ id, sessionId, question, reference }: Bubble, round: Round, thread: SideThread): Promise<void> {
    await Promise.resolve() // 先发布 answering 并占位；同步双提交、关闭也看到当前轮。
    const { requestId, controller: { signal } } = round
    let result: SideResult
    let notStarted = false
    try {
      if (signal.aborted) throw new SideRequestNotStartedError(this.t('error.cancelled'))
      result = await this.transport.run(sessionId, requestId, question, signal, reference, thread)
    } catch (error) {
      notStarted = error instanceof SideRequestNotStartedError
      result = { kind: 'error', text: messageOf(error) }
    }
    if (this.rounds.get(id) !== round) return
    // 本地 abort 的 run 可能只是中止了轮询，远端仍在执行。只有确认终态/未启动，或 close 成功移除，才释放额度。
    if (!signal.aborted || result.kind === 'success' || notStarted) this.inFlight.delete(round)
    if (result.kind === 'success') {
      round.end = 'settled'
      const completed = { answer: result.text, lastAnsweredAt: Date.now(), nativeThread: true } as const
      if (!signal.aborted) this.update(id, { phase: 'done', ...completed })
      // 显式关闭可能失败，保留迟到的答案。用户主动停止的续问则不展示或保存这轮答案。
      else if (!this.snapshot.find(item => item.id === id)?.stopping) this.update(id, completed)
    } else if (notStarted) {
      round.end = 'not-started'
      if (signal.aborted) this.finishClose(id)
      else this.update(id, { phase: 'error', error: result.text })
    } else if (signal.aborted) {
      round.end = 'aborted'
      if (round.closeFenced) this.finishClose(id)
    } else {
      round.end = 'settled'
      this.update(id, { phase: 'error', error: result.text })
    }
  }

  close(id: string): Promise<void> {
    const item = this.snapshot.find(bubble => bubble.id === id)
    return item ? this.cancel(item, false) : Promise.resolve()
  }

  /** 停止在途追问并回到最近一次成功回答；首问无可回退的问答，沿用关闭。 */
  stop(id: string): Promise<void> {
    const item = this.snapshot.find(bubble => bubble.id === id)
    const round = this.rounds.get(id)
    if (round?.admission) round.admission.cancelled = true
    if (!item || (item.phase !== 'answering' && !item.stopping)) return round?.closing ?? Promise.resolve()
    return this.cancel(item, Boolean(item.history?.length))
  }

  private cancel(item: Bubble, keepHistory: boolean): Promise<void> {
    const { id } = item
    const round = this.rounds.get(id)
    if (round?.admission) round.admission.cancelled = true
    if (round?.closing) {
      // dispose / 显式关闭可接管正在停止的轮，但停止不能把整窗关闭降级为回退。
      if (!keepHistory && item.stopping) this.update(id, { stopping: undefined })
      return round.closing
    }
    // 恢复的已完成快照没有运行身份；不将旧 Bubble.id 当作要取消的请求。
    if (!round || round.end === 'not-started') { this.finishClose(id); return Promise.resolve() }
    const operation = Promise.resolve().then(() => this.closeRound(item.id, item.sessionId, round))
    round.closing = operation // 先登记再通知监听者，重入 close() 也只发一次。
    this.update(id, { phase: 'closing', error: undefined, closeFailed: false, stopping: keepHistory || undefined })
    if (round.end === 'pending') round.controller.abort()
    return operation
  }

  private confirmCleanup(sessionId: string, round: Round): Promise<void> {
    const send = async () => {
      const result = await this.transport.close(sessionId, round.requestId)
      if (result?.kind !== 'success') throw new Error(result?.text || this.t('error.backend'))
    }
    return round.cleanup ??= send().catch(error => { round.cleanup = undefined; throw error })
  }

  private async closeRound(id: string, sessionId: string, round: Round): Promise<void> {
    try {
      if (this.rounds.get(id) !== round) return
      await this.confirmCleanup(sessionId, round)
      if (this.rounds.get(id) !== round) return
      this.finishClose(id)
    } catch (error) {
      if (this.rounds.get(id) !== round) return
      if (error instanceof SideRequestNotStartedError) {
        // 关闭被围栏拒绝只说明这次关闭没进 handler，不能说明启动没开始。
        round.closeFenced = true
        if (round.end === 'aborted' || round.end === 'not-started') { this.finishClose(id); return }
      }
      this.update(id, { phase: 'error', closeFailed: true, error: messageOf(error) })
    } finally { round.closing = undefined }
  }

  async dispose(): Promise<void> {
    this.disposed = true
    this.drafts.clear()
    await Promise.all(this.snapshot.map(item => this.close(item.id)))
  }
  private finishClose(id: string): void {
    const round = this.rounds.get(id)
    if (round) this.inFlight.delete(round)
    this.rounds.delete(id)
    const item = this.snapshot.find(bubble => bubble.id === id)
    const history = !this.disposed && item?.stopping ? item.history : undefined
    if (history?.length) {
      // 与刷新恢复一样只是已完成文本；不要恢复旧 requestId 或重放已结束任务。
      this.update(id, { ...history[history.length - 1]!, history: history.slice(0, -1), phase: 'done', error: undefined, closeFailed: undefined, stopping: undefined })
    } else {
      this.drafts.delete(id)
      this.publish(this.snapshot.filter(bubble => bubble.id !== id))
    }
  }
  private update(id: string, patch: Partial<Bubble>): void { this.publish(this.snapshot.map(item => item.id === id ? { ...item, ...patch } : item)) }
  private publish(snapshot: readonly Bubble[]): void { this.snapshot = snapshot; for (const listener of this.listeners) listener() }
}
