import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import type { BubbleStore } from './bubbles'
import type { BtwTranslate } from '../locales'
import { MAX_QUESTION_LENGTH, MAX_REFERENCE_LENGTH } from '../shared'
import { captureSelection } from './selection'
import { formatAsBlockquote } from './official-quote'
import { registerAskHandler, attachNativeAskButton } from './NativeBtwAsk'

interface DraftInput {
  state: { getSnapshot(): { draft: string } }
  setDraft(text: string): void
  focus?(): void
  notify?(level: 'info' | 'error', text: string): void
  insertQuote?(text: string): boolean
}

type SelectionDraft = {
  form: false
  reference: string
  x: number
  y: number
  bottom: number
  keyboard: boolean
} | {
  form: true
  sessionId: string
  reference?: string
}

/** 正文选区浮层不抢选区；划词和快捷键旁问共用 Modal。 */
export function SelectionAsk(props: {
  store: BubbleStore
  sessionId: string
  t: BtwTranslate
  input?: DraftInput
  registerShortcutOpen?: (sessionId: string, open: () => void) => () => void
}): React.JSX.Element {
  const { store, sessionId, t, input, registerShortcutOpen } = props
  const anchor = useRef<HTMLSpanElement>(null)
  const menu = useRef<HTMLDivElement | null>(null)
  const questionField = useRef<HTMLTextAreaElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)
  const focusAfterClose = useRef<HTMLElement | null>(null)
  const mounted = useRef(false)
  const formOpen = useRef(false)
  const submitting = useRef(false)
  const composition = useRef({ active: false, ended: false })
  const [draft, setDraft] = useState<SelectionDraft>()
  const [question, setQuestion] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const closeForm = () => {
    if (!formOpen.current) return
    focusAfterClose.current = previousFocus.current
    setDraft(undefined)
  }
  const dismiss = () => {
    if (!submitting.current) closeForm()
  }

  const openForm = useCallback((reference?: string) => {
    // 注册回调在 React 渲染前也可能被连续调用；已有弹窗的问句不应被清空。
    if (formOpen.current || submitting.current) return
    formOpen.current = true
    const active = anchor.current?.ownerDocument.activeElement ?? null
    if (!menu.current?.contains(active)) {
      previousFocus.current = active instanceof HTMLElement ? active : null
    }
    composition.current = { active: false, ended: false }
    setQuestion('')
    setError('')
    setDraft({ form: true, sessionId, reference })
  }, [sessionId])

  useLayoutEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  // 支持外部原生选区交互主动唤起旁问弹窗
  useEffect(() => registerAskHandler(sessionId, openForm), [sessionId, openForm])

  useLayoutEffect(() => {
    if (!registerShortcutOpen) return
    let registered = true
    const unregister = registerShortcutOpen(sessionId, () => { if (registered) openForm() })
    return () => {
      registered = false
      unregister()
    }
  }, [registerShortcutOpen, sessionId, openForm])

  useLayoutEffect(() => {
    formOpen.current = draft?.form === true
    if (draft?.form) {
      const field = questionField.current
      // 用宿主初始聚焦标记，避免 React autoFocus 早于 Modal 记录原焦点。
      if (field && field.ownerDocument.activeElement !== field) field.focus({ preventScroll: true })
    } else {
      const previous = focusAfterClose.current
      focusAfterClose.current = null
      if (previous?.isConnected && !previous.closest('[hidden], [inert]')) previous.focus({ preventScroll: true })
    }
  }, [draft?.form])

  useEffect(() => {
    const scope = anchor.current?.closest<HTMLElement>('[data-conversation-scroll]')
    // 不猜测第三方布局；不影响独立的快捷键入口。
    if (!scope) return

    // 动态融合：当宿主展示官方选区浮层时，并排融入「旁问」按钮
    const detachNative = attachNativeAskButton(scope, sessionId, t)

    const open = (event: MouseEvent | KeyboardEvent) => {
      // 只响应选区按键，避免 Escape 的 keyup 撤销刚发生的关闭。
      if (event instanceof KeyboardEvent && (event.isComposing || !(event.key === 'Shift' || (event.shiftKey && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key))))) return
      if (formOpen.current || submitting.current || (event instanceof MouseEvent && event.button !== 0)) return
      if (event.defaultPrevented || !(event.target instanceof Element)) return

      // 若宿主已唤起原生选区浮层并融入了旁问按钮，自建浮层不重复弹出
      const nativeSurface = scope.ownerDocument.querySelector<HTMLElement>('[data-text-interaction-surface]:not([aria-hidden="true"])')
      if (nativeSurface && nativeSurface.querySelector('.btw-native-ask-button')) {
        return
      }

      const reference = captureSelection(scope, event.target)
      if (!reference) return
      const rect = document.getSelection()!.getRangeAt(0).getBoundingClientRect()
      previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      setQuestion('')
      setError('')
      setDraft({
        reference,
        x: rect.left + rect.width / 2,
        y: rect.top,
        bottom: rect.bottom,
        keyboard: event instanceof KeyboardEvent && event.key === 'Shift',
        form: false,
      })
    }
    scope.addEventListener('mouseup', open)
    scope.addEventListener('keyup', open)
    return () => {
      detachNative()
      scope.removeEventListener('mouseup', open)
      scope.removeEventListener('keyup', open)
    }
  }, [sessionId, t])

  useLayoutEffect(() => {
    const element = menu.current
    if (!draft || draft.form || !element) return
    if (typeof element.showPopover === 'function' && typeof element.hidePopover === 'function') {
      element.setAttribute('popover', 'manual')
      if (!element.matches(':popover-open')) element.showPopover()
    }
    const rect = element.getBoundingClientRect()
    element.style.left = `${Math.max(8, Math.min(draft.x - rect.width / 2, window.innerWidth - rect.width - 8))}px`
    element.style.top = `${Math.max(8, Math.min(draft.y >= rect.height + 16 ? draft.y - rect.height - 8 : draft.bottom + 8, window.innerHeight - rect.height - 8))}px`
    if (draft.keyboard) element.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
  }, [draft])

  // 只在浮层类型切换或卸载时释放顶层
  useLayoutEffect(() => {
    const element = menu.current
    return () => {
      if (!element) return
      if (typeof element.hidePopover === 'function' && element.hasAttribute('popover') && element.matches(':popover-open')) element.hidePopover()
    }
  }, [draft?.form])

  useEffect(() => {
    if (!draft) return
    const scope = anchor.current?.closest<HTMLElement>('[data-conversation-scroll]')
    // 会话可能只隐藏而不卸载；顶层菜单不能脱离原会话继续显示。
    const hide = () => setDraft(undefined)
    const hideMenu = () => { if (!draft.form) hide() }
    const visibility = () => { if (document.hidden) hideMenu() }
    const scroll = (event: Event) => {
      if (event.target instanceof Node && menu.current?.contains(event.target)) return
      hideMenu()
    }
    const outside = (event: MouseEvent) => { if (!menu.current?.contains(event.target as Node)) hideMenu() }
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') hideMenu() }
    const selection = () => { if (document.getSelection()?.isCollapsed && !menu.current?.contains(document.activeElement)) hideMenu() }
    document.addEventListener('mousedown', outside, true)
    document.addEventListener('keydown', key)
    document.addEventListener('selectionchange', selection)
    window.addEventListener('blur', hideMenu)
    window.addEventListener('resize', hideMenu)
    document.addEventListener('visibilitychange', visibility)
    scope?.addEventListener('scroll', scroll, true)
    const observer = typeof IntersectionObserver === 'undefined' ? undefined : new IntersectionObserver(entries => {
      if (entries.some(entry => !entry.isIntersecting)) hide()
    })
    if (scope) observer?.observe(scope)
    return () => {
      document.removeEventListener('mousedown', outside, true)
      document.removeEventListener('keydown', key)
      document.removeEventListener('selectionchange', selection)
      window.removeEventListener('blur', hideMenu)
      window.removeEventListener('resize', hideMenu)
      document.removeEventListener('visibilitychange', visibility)
      scope?.removeEventListener('scroll', scroll, true)
      observer?.disconnect()
    }
  }, [draft])

  const reference = draft?.reference
  const oversizedReference = reference !== undefined && reference.length > MAX_REFERENCE_LENGTH
  const send = async (value: string) => {
    const trimmed = value.trim()
    if (!draft?.form || submitting.current || !trimmed || oversizedReference) return
    submitting.current = true
    setBusy(true)
    setError('')
    try {
      if (reference === undefined) await store.ask(draft.sessionId, trimmed)
      else await store.ask(draft.sessionId, trimmed, reference)
      if (mounted.current) closeForm()
    } catch (issue) {
      if (mounted.current) setError(issue instanceof Error ? issue.message : String(issue))
    } finally {
      submitting.current = false
      if (mounted.current) setBusy(false)
    }
  }

  const questionKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // WebKit 可能先发 compositionend，再发确认选字的 keydown。
    const ime = composition.current
    const composing = ime.active || ime.ended || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229
    ime.ended = false
    if (event.key !== 'Enter' && event.key !== 'Escape') return
    // 旁问输入的 Enter / Escape 不交给主输入框；保留换行、输入法的默认行为。
    event.stopPropagation()
    if (composing || event.shiftKey || event.defaultPrevented) return
    if (event.key === 'Escape' && (event.ctrlKey || event.altKey || event.metaKey)) return
    event.preventDefault()
    if (event.repeat) return
    if (event.key === 'Escape') dismiss()
    else void send(question)
  }

  const add = () => {
    if (!draft || draft.form) return
    try {
      let inserted = false

      // 1. 新宿主：优先调用原生 insertQuote，呈现官方交互式链接 QuoteNode
      if (input && typeof input.insertQuote === 'function') {
        try {
          inserted = Boolean(input.insertQuote(draft.reference))
        } catch {}
      }

      // 2. 兜底保护：当宿主拒绝插入（如正处于提交中、非 plain 阶段或禁用引用）或缺少 insertQuote 时，
      //    追加 Markdown blockquote 格式至草稿，确保用户引用绝不静默丢失
      if (!inserted && input) {
        const quoteMarkdown = formatAsBlockquote(draft.reference)
        const currentDraft = input.state?.getSnapshot?.()?.draft ?? ''
        const nextDraft = currentDraft.trim()
          ? `${currentDraft.trimEnd()}\n\n${quoteMarkdown}\n\n`
          : `${quoteMarkdown}\n\n`
        input.setDraft?.(nextDraft)
      }

      input?.focus?.()
      setDraft(undefined)
    } catch (issue) {
      const msg = issue instanceof Error ? issue.message : String(issue)
      if (input?.notify) {
        input.notify('error', msg)
      } else {
        setError(msg)
      }
    }
  }

  return (
    <>
      <span ref={anchor} hidden />
      {draft && !draft.form && (
        <div
          ref={menu}
          className="btw-selection-menu"
          role="toolbar"
          aria-label={t('selection.ask')}
          onMouseDown={event => event.preventDefault()}
        >
          <button type="button" onClick={add}>{t('selection.add')}</button>
          <button type="button" onClick={() => openForm(draft.reference)}>{t('selection.btw')}</button>
        </div>
      )}
      {draft?.form && (
        <Modal
          open={draft.form}
          onClose={dismiss}
          title={t(reference === undefined ? 'command.label' : 'selection.ask')}
          closeLabel={t('selection.cancel')}
          className="btw-selection-dialog btw-selection-modal"
          footer={
            <div className="btw-selection-actions">
              <Button variant="outline" disabled={busy} onClick={dismiss}>
                {t('selection.cancel')}
              </Button>
              {reference !== undefined && (
                <Button
                  variant="outline"
                  disabled={busy || oversizedReference}
                  onClick={() => { void send(t('selection.explain')) }}
                >
                  {t('selection.explain')}
                </Button>
              )}
              <Button
                variant="primary"
                disabled={busy || !question.trim() || oversizedReference}
                onClick={() => { void send(question) }}
              >
                {t('selection.send')}
              </Button>
            </div>
          }
        >
          <form onSubmit={event => { event.preventDefault(); event.stopPropagation(); void send(question) }}>
            {reference !== undefined && (
              <details className="btw-reference">
                <summary>
                  <span className="btw-reference-tag">{t('quote.source')}</span> {t('selection.reference')} · {reference.length}
                  <span className="btw-reference-preview">{reference.slice(0, 120)}{reference.length > 120 ? '…' : ''}</span>
                </summary>
                <blockquote>{reference}</blockquote>
              </details>
            )}
            <label className="btw-selection-label">
              <span>{t('selection.question')}</span>
              <textarea
                ref={questionField}
                value={question}
                disabled={busy}
                maxLength={MAX_QUESTION_LENGTH}
                placeholder={t(reference === undefined ? 'command.hint' : 'selection.questionPlaceholder')}
                data-modal-autofocus
                onChange={event => setQuestion(event.target.value)}
                onCompositionStart={() => { composition.current.active = true }}
                onCompositionEnd={() => {
                  composition.current.active = false
                  composition.current.ended = true
                }}
                onKeyUp={() => { composition.current.ended = false }}
                onBlur={() => { composition.current = { active: false, ended: false } }}
                onKeyDown={questionKeyDown}
              />
            </label>
            {reference !== undefined && <p className="btw-selection-hint">{t('selection.context')}</p>}
            {oversizedReference && <p className="btw-error" role="alert">{t('error.reference')}</p>}
            {error && <p className="btw-error" role="alert">{error}</p>}
          </form>
        </Modal>
      )}
    </>
  )
}
