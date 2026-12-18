import React, { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Check, ChevronDown, ChevronUp, ClipboardPaste, Copy, LoaderCircle, MessageCircle, Pencil, Square, X } from 'lucide-react'
import { MAX_QUESTION_LENGTH } from '../limits'
import { AnswerMarkdown } from './answer-markdown'
import { completedTurns, MAX_BUBBLE_TITLE_LENGTH, type Bubble, type BubbleStore } from './bubbles'
import { loadDockView, saveDockView, tabStorage, type DockViewMemory } from './bubble-cache'
import type { BtwTranslate } from '../locales'

type InsertTranscript = (text: string) => void
type FollowUp = (question: string) => Promise<unknown>
type DraftStore = Pick<BubbleStore, 'getDraft' | 'setDraft'>
type Admission = Promise<{ sent: string | undefined } | { error: string }>
const MemoAnswerMarkdown = memo(AnswerMarkdown)
// WebKit 确认候选词时，普通 Enter 可能在 compositionend 之后约 10ms 才到。
const IME_ENTER_GRACE_MS = 32

// 切会话会卸载输入框；重挂时接回本窗尚在等待的准入，而不是解锁重发。
// 只保留尚未 settle 的 promise，不改气泡快照、不进 sessionStorage。
const pendingByStore = new WeakMap<DraftStore, Map<string, Admission>>()
function admissionsFor(store?: DraftStore): Map<string, Admission> {
  const existing = store && pendingByStore.get(store)
  if (existing) return existing
  const pending = new Map<string, Admission>()
  if (store) pendingByStore.set(store, pending)
  return pending
}

function errorMessage(issue: unknown, fallback: string): string {
  const message = issue instanceof Error ? issue.message : issue
  return typeof message === 'string' && message.trim() ? message : fallback
}

/** 操作始终拿这条回答的原始 Markdown，不从渲染后的 DOM 或最新一轮反推。 */
function CopyAnswerButton({ answer, t, onError }: {
  answer: string; t: BtwTranslate; onError: (message: string) => void
}): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(answer)
      setCopied(true)
      onError('')
    } catch { setCopied(false); onError(t('error.copy')) }
  }
  return <button type="button" title={t(copied ? 'action.copied' : 'action.copy')} aria-label={t('action.copy')} onClick={() => { void copy() }}>
    {copied ? <Check size={16} /> : <Copy size={16} />}
  </button>
}

function transcriptMarkdown(item: Bubble, t: BtwTranslate): string {
  const turns = completedTurns(item)
  if (!turns.length) return ''
  const question = t('transcript.question'), answer = t('transcript.answer')
  const body = turns.map(turn => `**${question}**\n\n${turn.question}\n\n**${answer}**\n\n${turn.answer}`).join('\n\n')
  return `${t('transcript.title')}\n\n${body}`
}

function InsertTranscriptButton({ item, t, onInsert, onError }: {
  item: Bubble; t: BtwTranslate; onInsert: InsertTranscript; onError: (message: string) => void
}): React.JSX.Element | null {
  const text = useMemo(() => transcriptMarkdown(item, t), [item, t])
  const [lastInserted, setLastInserted] = useState<string>()
  const recent = useRef<{ text: string; timer: ReturnType<typeof setTimeout> } | null>(null)
  useEffect(() => () => clearTimeout(recent.current?.timer), [])
  if (!text) return null
  const inserted = lastInserted === text
  const insert = () => {
    if (recent.current?.text === text) return
    try {
      onInsert(text)
      setLastInserted(text)
      onError('')
      // 合并同一份问答的双击，但新增成功轮次后可以立即贴回新内容。
      clearTimeout(recent.current?.timer)
      recent.current = { text, timer: setTimeout(() => { recent.current = null; setLastInserted(undefined) }, 1_600) }
    } catch (issue) {
      onError(errorMessage(issue, t('error.insertAnswer')))
    }
  }
  return <button type="button" className="btw-insert" title={t('action.insertAnswer')} aria-label={t(inserted ? 'action.insertedAnswer' : 'action.insertAnswer')} aria-disabled={inserted || undefined} onClick={insert}>
    {inserted ? <Check size={14} aria-hidden="true" /> : <ClipboardPaste size={14} aria-hidden="true" />}
    <span aria-live="polite">{t(inserted ? 'action.insertedAnswer' : 'action.insertAnswer')}</span>
  </button>
}

function FollowUpInput({ item, collapsed, t, followUp, drafts }: {
  item: Bubble; collapsed: boolean; t: BtwTranslate; followUp: FollowUp; drafts?: DraftStore
}): React.JSX.Element | null {
  const { id } = item
  const [draft, setDraft] = useState(() => drafts?.getDraft(id))
  const pending = useMemo(() => admissionsFor(drafts), [drafts])
  const [submitting, setSubmitting] = useState(() => pending.get(id))
  const [error, setError] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  const composing = useRef(false)
  const compositionEnd = useRef(-Infinity)
  // 已接收但执行失败时可编辑原问题再问；用户在等待期间写的新草稿优先。
  const value = draft ?? (item.phase === 'error' && !item.closeFailed ? item.question : '')
  const readOnly = Boolean(submitting) || item.phase === 'closing' || Boolean(item.closeFailed)
  const blocked = readOnly || item.phase === 'answering' || !value.trim()
  useEffect(() => {
    if (!submitting) return
    let watching = true
    void submitting.then(result => {
      if (!watching) return
      if ('error' in result) setError(result.error)
      else setDraft(current => drafts ? drafts.getDraft(id) : current === result.sent ? undefined : current)
      setSubmitting(undefined)
    })
    return () => { watching = false }
  }, [submitting, drafts, id])
  const submit = () => {
    if (blocked || pending.has(id)) return
    setError('')
    const operation: Admission = Promise.resolve().then(() => followUp(value)).then(() => {
      if (drafts && drafts.getDraft(id) === draft) drafts.setDraft(id, undefined)
      return { sent: draft }
    }, issue => ({ error: errorMessage(issue, t('error.request')) }))
    pending.set(id, operation)
    setSubmitting(operation)
    void operation.then(() => pending.delete(id))
  }
  // 仅隐藏输入框，不丢用户在此气泡尚未发出的草稿。
  if (collapsed) return null
  return <div className="btw-followup">
    <div className="btw-followup-row" aria-busy={Boolean(submitting)}>
      <textarea ref={field} rows={1} value={value} maxLength={MAX_QUESTION_LENGTH} readOnly={readOnly}
        aria-label={t('action.followUp')} placeholder={t('bubble.followUpPlaceholder')}
        onChange={event => { event.stopPropagation(); drafts?.setDraft(id, event.target.value); setDraft(event.target.value); setError('') }}
        onPaste={event => event.stopPropagation()}
        onFocus={() => { composing.current = false }}
        onCompositionStart={event => { event.stopPropagation(); composing.current = true }}
        onCompositionEnd={event => { event.stopPropagation(); composing.current = false; compositionEnd.current = performance.now() }}
        onKeyUp={event => event.stopPropagation()}
        onKeyDown={event => {
          event.stopPropagation()
          if (event.key !== 'Enter' || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return
          if (composing.current || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return
          event.preventDefault()
          if (!event.repeat && performance.now() - compositionEnd.current > IME_ENTER_GRACE_MS) void submit()
        }} />
      <button type="button" disabled={blocked} onClick={event => {
        // 按钮随即会禁用，把原本就在这里的焦点留在本窗，绝不主动聚焦主编辑器。
        if (event.currentTarget === event.currentTarget.ownerDocument.activeElement) field.current?.focus({ preventScroll: true })
        void submit()
      }}>{t('action.followUp')}</button>
    </div>
    {submitting && (item.phase === 'done' || item.phase === 'error') && !item.closeFailed && <div className="btw-status" role="status"><LoaderCircle size={14} className="btw-spinner" aria-hidden="true" />{t('status.preparingFollowUp')}</div>}
    {error && <p className="btw-error" role="alert">{error}</p>}
  </div>
}

// 不阻止按钮、链接等原生键盘操作，只避免它们的 Enter 被外层编辑器当成发送。
function containEnter(event: React.KeyboardEvent<HTMLElement>): void {
  if (event.key === 'Enter') event.stopPropagation()
}

export function BubbleView({ item, close, stop, t, collapsed, onToggleCollapse, onFollowUp, onInsert, onRename, drafts }: {
  item: Bubble
  close: () => void
  stop?: () => void
  t: BtwTranslate
  collapsed: boolean
  onToggleCollapse: () => void
  onFollowUp?: FollowUp
  onInsert?: InsertTranscript
  onRename?: (title: string | undefined) => void
  drafts?: DraftStore
}): React.JSX.Element {
  const [actionError, setActionError] = useState('')
  const [restoringTurn, setRestoringTurn] = useState<number>()
  const [editingTitle, setEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState('')
  const titleInput = useRef<HTMLInputElement>(null)
  const editingTitleRef = useRef(false)
  const titleComposing = useRef(false)
  const titleCompositionEnd = useRef(-Infinity)
  const transcript = useRef<HTMLDivElement>(null)
  const currentTurn = useRef<HTMLDivElement>(null)
  const following = useRef(true)
  const history = item.history ?? []
  const busy = item.phase === 'answering' || item.phase === 'closing'
  const labels = useMemo(() => ({
    code: { copyLabel: t('action.copyCode'), copiedLabel: t('action.copiedCode') },
    footnotes: t('bubble.footnotes'),
  }), [t])
  // 只滚动本窗到新问题的开头；长回答从头阅读，不抢走正在翻看旧回答的用户的位置。
  useLayoutEffect(() => { following.current = true }, [collapsed, history.length, item.question])
  useLayoutEffect(() => {
    if (history.length && following.current && transcript.current && currentTurn.current) {
      transcript.current.scrollTop = currentTurn.current.offsetTop
    }
  }, [collapsed, history.length, item.question, item.phase])
  useLayoutEffect(() => {
    if (!editingTitle) return
    const field = titleInput.current
    if (field) {
      field.focus({ preventScroll: true })
      field.select()
    }
  }, [editingTitle])

  const defaultTitle = collapsed ? item.question : (history[0]?.question ?? item.question)
  const shownTitle = item.title ?? defaultTitle
  const startTitleEdit = () => {
    if (!onRename) return
    editingTitleRef.current = true
    titleComposing.current = false
    titleCompositionEnd.current = -Infinity
    setTitleDraft(shownTitle)
    setEditingTitle(true)
  }
  const finishTitleEdit = (commit: boolean) => {
    if (!editingTitleRef.current) return
    editingTitleRef.current = false
    const next = titleDraft.trim().slice(0, MAX_BUBBLE_TITLE_LENGTH)
    if (commit && onRename) onRename(next || undefined)
    setEditingTitle(false)
  }

  const isStop = item.phase === 'answering' || item.stopping
  const stopOrCloseTitle = item.closeFailed
    ? t(item.stopping ? 'action.retryStop' : 'action.retryClose')
    : t(isStop ? 'action.stop' : 'action.close')
  const stopOrClose = isStop && stop ? () => {
    if (history.length) setRestoringTurn(history.length - 1)
    stop()
  } : close
  const status = <>
    {busy && <div className="btw-status" role="status"><LoaderCircle size={14} className="btw-spinner" />{t(item.stopping ? 'status.stopping' : item.phase === 'closing' ? 'status.closing' : 'status.answering')}</div>}
    {item.error && <p className="btw-error" role="alert">{item.closeFailed ? t(item.stopping ? 'error.stop' : 'error.close', { detail: item.error }) : item.error}</p>}
  </>
  return <article className="btw-bubble" data-btw-phase={item.phase} aria-label={t('bubble.label')} onKeyDown={containEnter} onKeyUp={containEnter}>
    <div className="btw-header">
      <span className="btw-symbol"><MessageCircle size={16} /></span>
      {editingTitle
        ? <input
          ref={titleInput}
          className="btw-title-input"
          value={titleDraft}
          maxLength={MAX_BUBBLE_TITLE_LENGTH}
          aria-label={t('action.renameTitle')}
          title={t('action.renameTitle')}
          onChange={event => { setTitleDraft(event.target.value) }}
          onBlur={() => { finishTitleEdit(true) }}
          onCompositionStart={() => { titleComposing.current = true }}
          onCompositionEnd={() => {
            titleComposing.current = false
            titleCompositionEnd.current = performance.now()
          }}
          onKeyDown={event => {
            event.stopPropagation()
            if (event.key === 'Enter') {
              if (titleComposing.current || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229
                || performance.now() - titleCompositionEnd.current <= IME_ENTER_GRACE_MS) return
              event.preventDefault()
              if (!event.repeat) finishTitleEdit(true)
            } else if (event.key === 'Escape') {
              if (titleComposing.current || event.nativeEvent.isComposing) return
              event.preventDefault()
              finishTitleEdit(false)
            }
          }}
        />
        : <span
          className="btw-question"
          data-btw-editable={onRename ? 'true' : undefined}
          title={onRename ? t('action.renameTitle') : undefined}
          onDoubleClick={onRename ? startTitleEdit : undefined}
        >{shownTitle}</span>}
      <div className="btw-actions">
        {onInsert && <InsertTranscriptButton item={item} t={t} onInsert={onInsert} onError={setActionError} />}
        {collapsed && !item.stopping && item.answer && <CopyAnswerButton key={history.length} answer={item.answer} t={t} onError={setActionError} />}
        {onRename && !editingTitle && (
          <button type="button" title={t('action.renameTitle')} aria-label={t('action.renameTitle')} onClick={startTitleEdit}>
            <Pencil size={15} />
          </button>
        )}
        <button type="button" title={t(collapsed ? 'action.expand' : 'action.collapse')} aria-label={t(collapsed ? 'action.expand' : 'action.collapse')} aria-expanded={!collapsed} onClick={onToggleCollapse}>{collapsed ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</button>
        <button
          type="button"
          className={isStop ? 'btw-action-stop' : undefined}
          title={stopOrCloseTitle}
          aria-label={stopOrCloseTitle}
          disabled={item.phase === 'closing'}
          onClick={stopOrClose}
        >
          {isStop ? <Square size={14} /> : <X size={16} />}
        </button>
      </div>
    </div>
    {actionError && <p className="btw-error" role="alert">{actionError}</p>}
    {collapsed ? status : <div className="btw-transcript" role="region" aria-label={history[0]?.question ?? item.question} tabIndex={0} ref={transcript} onScroll={event => {
      const { scrollTop, scrollHeight, clientHeight } = event.currentTarget
      following.current = scrollHeight - clientHeight - scrollTop <= 2
    }}>
      {item.reference && <details className="btw-reference"><summary>{t('selection.reference')}</summary><blockquote>{item.reference}</blockquote></details>}
      {[...history, item].map((turn, index) => <div key={index} className="btw-turn" role="group" aria-label={turn.question} ref={index === history.length ? currentTurn : undefined}>
        {index > 0 && <div className="btw-turn-question">{turn.question}</div>}
        {turn.answer && !(index === history.length && item.stopping) && <>
          <div className="btw-actions btw-answer-actions"><CopyAnswerButton answer={turn.answer} t={t} onError={setActionError} /></div>
          <div className="btw-answer"><MemoAnswerMarkdown text={turn.answer} labels={labels} imageLabel={t('bubble.image')} /></div>
        </>}
        {index === history.length && status}
      </div>)}
    </div>}
    {item.phase === 'done' && history.length === restoringTurn && <div className="btw-status" role="status"><Check size={14} />{t('status.followUpStopped')}</div>}
    {onFollowUp && <FollowUpInput item={item} collapsed={collapsed} t={t} followUp={onFollowUp} drafts={drafts} />}
  </article>
}

export function BubbleDock({ store, sessionId, t, onInsert, allowFollowUp = true, layout = 'dock', emptyContent }: {
  store: BubbleStore; sessionId: string; t: BtwTranslate; onInsert?: InsertTranscript; allowFollowUp?: boolean
  layout?: 'dock' | 'panel'; emptyContent?: React.ReactNode
}): React.ReactNode {
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
  const items = snapshot.filter(item => item.sessionId === sessionId)
  const latestId = items.at(-1)?.id

  // 手动覆盖状态：记录用户手动指定的展开 id（或 null 全部收起），同时记录设置该偏好时见到的气泡集合
  const storage = useMemo(() => tabStorage(), [])
  const persisted = useMemo(() => loadDockView(storage, sessionId), [storage, sessionId])
  const [manualOverride, setManualOverride] = useState<{ sessionId: string; value: DockViewMemory } | undefined>()
  const manual: DockViewMemory | undefined = manualOverride?.sessionId === sessionId ? manualOverride.value : persisted
  const setManual = (value: DockViewMemory) => {
    setManualOverride({ sessionId, value })
    saveDockView(storage, sessionId, value)
  }

  // 仅当新气泡产生时（当前列表出现以往未见的新 id），才抢走展开焦点；单纯删除气泡不重置用户的手动偏好
  const hasNewlyAddedBubble = manual !== undefined && items.some(item => !manual.knownIds.includes(item.id))
  const currentIds = items.map(item => item.id)

  const isPinnedValid = manual !== undefined && !hasNewlyAddedBubble && manual.id !== null
    ? items.some(item => item.id === manual.id)
    : false

  const effectiveExpandedId = manual === undefined || hasNewlyAddedBubble
    ? latestId
    : (manual.id === null ? null : (isPinnedValid ? manual.id : latestId))

  if (!items.length) return emptyContent ?? null
  return <div className={layout === 'panel' ? 'btw-dock btw-dock-panel' : 'btw-dock'}>
    {items.map(item => (
      <BubbleView
        key={item.id}
        item={item}
        t={t}
        drafts={store}
        onInsert={onInsert}
        onFollowUp={allowFollowUp ? question => store.followUp(item.id, question) : undefined}
        onRename={title => store.rename(item.id, title)}
        collapsed={item.id !== effectiveExpandedId}
        onToggleCollapse={() => {
          if (item.id === effectiveExpandedId) setManual({ id: null, knownIds: currentIds })
          else setManual({ id: item.id, knownIds: currentIds })
        }}
        stop={() => { void store.stop(item.id) }}
        close={() => { void store.close(item.id) }}
      />
    ))}
  </div>
}
