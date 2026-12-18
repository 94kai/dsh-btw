import { isSideId, MAX_QUESTION_LENGTH, MAX_REFERENCE_LENGTH, type SideTurn } from '../shared'
import { completedTurns, MAX_BUBBLES_PER_SESSION, MAX_BUBBLE_TITLE_LENGTH, MAX_THREAD_TURNS, type Bubble } from './bubbles'

const KEY = 'michengai.btw:completed:v1'
const VIEW_KEY = 'michengai.btw:view:v1'
const MAX_CACHE_CHARS = 1_000_000
const MAX_CACHED_BUBBLES = 60
const MAX_VIEW_SESSIONS = 100
type Cache = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface DockViewMemory {
  /** `null` means the user collapsed every bubble; otherwise the bubble they pinned open. */
  readonly id: string | null
  readonly knownIds: readonly string[]
}

type ViewMemory = Record<string, DockViewMemory>

function readViewMemory(cache: Cache | undefined): ViewMemory {
  try {
    const raw = cache?.getItem(VIEW_KEY)
    if (!raw || raw.length > 100_000) return {}
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const memory: ViewMemory = {}
    for (const [sessionId, value] of Object.entries(parsed)) {
      if (!sessionId || !value || typeof value !== 'object') continue
      const candidate = value as Partial<DockViewMemory>
      if (candidate.id !== null && typeof candidate.id !== 'string') continue
      if (typeof candidate.id === 'string' && !candidate.id) continue
      if (!Array.isArray(candidate.knownIds) || candidate.knownIds.length > MAX_CACHED_BUBBLES
        || !candidate.knownIds.every(id => typeof id === 'string' && id)) continue
      memory[sessionId] = { id: candidate.id, knownIds: candidate.knownIds }
    }
    return memory
  } catch { return {} }
}

/** Restore only the manual expand/collapse choice; new bubbles still take focus as before. */
export function loadDockView(cache: Cache | undefined, sessionId: string): DockViewMemory | undefined {
  const memory = readViewMemory(cache)[sessionId]
  return memory === undefined ? undefined : { id: memory.id, knownIds: [...memory.knownIds] }
}

export function saveDockView(cache: Cache | undefined, sessionId: string, memory: DockViewMemory): void {
  if (!cache) return
  try {
    const all = readViewMemory(cache)
    all[sessionId] = { id: memory.id, knownIds: memory.knownIds.slice(0, MAX_CACHED_BUBBLES) }
    const keys = Object.keys(all)
    for (const stale of keys.slice(0, Math.max(0, keys.length - MAX_VIEW_SESSIONS))) delete all[stale]
    cache.setItem(VIEW_KEY, JSON.stringify(all))
  } catch { /* unavailable storage */ }
}

/** 只用当前标签页；不跨标签页合并，也不在服务端另存旁聊记录。 */
export function tabStorage(): Cache | undefined {
  try { return typeof window !== 'undefined' ? window.sessionStorage : undefined }
  catch { return undefined }
}

function isTurn(value: unknown): value is SideTurn {
  if (typeof value !== 'object' || value === null) return false
  const turn = value as Partial<SideTurn>
  return typeof turn.question === 'string' && turn.question.length <= MAX_QUESTION_LENGTH && !!turn.question.trim()
    && typeof turn.answer === 'string' && !!turn.answer.trim()
}

/** 只从已完成文本重建窗口，不从存储中恢复执行状态或请求句柄。 */
export function loadCompletedBubbles(cache: Cache | undefined): Bubble[] {
  try {
    const raw = cache?.getItem(KEY)
    if (!raw || raw.length > MAX_CACHE_CHARS) return []
    const rows: unknown = JSON.parse(raw)
    if (!Array.isArray(rows) || rows.length > MAX_CACHED_BUBBLES) return []
    const restored: Bubble[] = []
    const ids = new Set<string>()
    const counts = new Map<string, number>()
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue
      const { id, sessionId, title, reference, turns, nativeThread, lastAnsweredAt } = row
      if (!isSideId(id) || ids.has(id)) continue
      if (typeof sessionId !== 'string' || !sessionId || (counts.get(sessionId) ?? 0) >= MAX_BUBBLES_PER_SESSION) continue
      if (title !== undefined && (typeof title !== 'string' || !title.trim() || title.length > MAX_BUBBLE_TITLE_LENGTH)) continue
      if (reference !== undefined && (typeof reference !== 'string' || !reference.trim() || reference.length > MAX_REFERENCE_LENGTH)) continue
      if (!Array.isArray(turns) || !turns.length || turns.length > MAX_THREAD_TURNS || !turns.every(isTurn)) continue
      const history = turns.map(({ question, answer }) => ({ question, answer }))
      const current = history.pop()!
      restored.push({ id, sessionId, ...(title === undefined ? {} : { title }), reference, history, ...current, phase: 'done',
        ...(nativeThread === true ? { nativeThread } : {}),
        ...(Number.isSafeInteger(lastAnsweredAt) && lastAnsweredAt >= 0 ? { lastAnsweredAt: Math.min(Date.now(), lastAnsweredAt) } : {}),
      })
      ids.add(id)
      counts.set(sessionId, (counts.get(sessionId) ?? 0) + 1)
    }
    return restored
  } catch { return [] }
}

/** 只保存成功的问答。追问期间刷新，应回到最近一次完成的回答。 */
export function saveCompletedBubbles(cache: Cache | undefined, bubbles: readonly Bubble[]): void {
  if (!cache) return
  try {
    const entries: Array<{ index: number; json: string }> = []
    // 容量不足时优先保留最近有新回答的旧窗，但不改变恢复后的显示顺序。
    const recent = bubbles.map((item, index) => ({ item, index }))
      .sort((a, b) => (b.item.lastAnsweredAt ?? 0) - (a.item.lastAnsweredAt ?? 0) || b.index - a.index)
    let size = 2 // 数组的方括号
    for (const { item, index } of recent) {
      if (entries.length >= MAX_CACHED_BUBBLES) break
      if (item.phase === 'closing' && !item.stopping) continue
      const turns = completedTurns(item)
      if (!turns.length) continue
      const available = MAX_CACHE_CHARS - size - (entries.length ? 1 : 0)
      const last = turns.at(-1)!
      if (last.question.length + last.answer.length > available) continue
      const { id, sessionId, title, reference, nativeThread, lastAnsweredAt } = item
      const meta = { id, sessionId, ...(title === undefined ? {} : { title }), reference, nativeThread, lastAnsweredAt }
      let entry = JSON.stringify({ ...meta, turns })
      // 整窗放不下时，优先保留最后一轮完整问答，而不是截断回答。
      if (entry.length > available && turns.length > 1) entry = JSON.stringify({ ...meta, turns: [last] })
      if (entry.length > available) continue
      size += entry.length + (entries.length ? 1 : 0)
      entries.push({ index, json: entry })
    }
    if (entries.length) cache.setItem(KEY, `[${entries.sort((a, b) => a.index - b.index).map(entry => entry.json).join(',')}]`)
    else cache.removeItem(KEY)
  } catch {
    // 禁用存储或配额不足不影响当前窗口；删除旧快照，避免恢复用户已关闭的窗口。
    try { cache.removeItem(KEY) } catch { /* unavailable storage */ }
  }
}
