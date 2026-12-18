// @vitest-environment jsdom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { BubbleDock, BubbleView } from '../src/client/BubbleView'
import { BubbleStore, type Bubble, type SideTransport } from '../src/client/bubbles'
import { translate } from '../src/locales'

let container: HTMLDivElement
let root: Root
const close = vi.fn()
const answer = '正常回答\n\n<script>window.compromised = true</script>\n\n[正常链接](https://example.com) [危险链接](javascript:alert%281%29)\n\n![图片说明](https://example.com/tracker.png)'
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  close.mockClear()
})
afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
const render = async () => {
  await act(async () => root.render(React.createElement(BubbleView, {
    item: { id: 'request01', sessionId: 'session', question: '问题', answer, phase: 'done' },
    close,
    t: translate('en'),
    collapsed: false,
    onToggleCollapse: () => {},
  })))
}
const click = async (label: string) => {
  const button = container.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
  expect(button).not.toBeNull()
  await act(async () => button!.click())
}

it('实际 Markdown 渲染拒绝 HTML、脚本链接和远程图片，并保护新窗口链接', async () => {
  await render()
  expect(container.querySelector('script')).toBeNull()
  expect(container.textContent).not.toContain('window.compromised')
  expect(container.querySelector('img')).toBeNull()
  expect(container.textContent).toContain('图片说明')
  const links = [...container.querySelectorAll('a')]
  expect(links[0]?.href).toBe('https://example.com/')
  expect(links[0]?.target).toBe('_blank')
  expect(links[0]?.rel.split(' ')).toEqual(expect.arrayContaining(['noreferrer', 'noopener']))
  expect(links[1]?.getAttribute('href') ?? '').not.toMatch(/^javascript:/i)
})

it('正在回答时提供停止按钮，支持中英文无障碍提示且点击触发取消', async () => {
  const item: Bubble = { id: 'request01', sessionId: 'session', question: '问题', answer: '', phase: 'answering' }
  await act(async () => root.render(React.createElement(BubbleView, { item, close, t: translate('en'), collapsed: false, onToggleCollapse: () => {} })))
  await click('Stop answering')
  expect(close).toHaveBeenCalledOnce()
  close.mockClear()
  await act(async () => root.render(React.createElement(BubbleView, { item, close, t: translate('zh'), collapsed: false, onToggleCollapse: () => {} })))
  await click('停止回答')
  expect(close).toHaveBeenCalledOnce()
  close.mockClear()
})

it('复制保留原始 Markdown；折叠、展开和关闭可操作', async () => {
  const writeText = vi.fn(async () => {})
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  const toggle = vi.fn()
  await act(async () => root.render(React.createElement(BubbleView, {
    item: { id: 'request01', sessionId: 'session', question: '问题', answer, phase: 'done' },
    close,
    t: translate('en'),
    collapsed: false,
    onToggleCollapse: toggle,
  })))
  await click('Copy answer')
  expect(writeText).toHaveBeenCalledWith(answer)
  expect(container.querySelector('button[title="Copied"]')).not.toBeNull()
  await click('Collapse answer')
  expect(toggle).toHaveBeenCalledOnce()
  await click('Close side question')
  expect(close).toHaveBeenCalledOnce()
})

it('BubbleDock 真实生命周期：新气泡自动展开老气泡折叠、手动操作后新气泡仍夺回焦点、关闭展开项回落最新', async () => {
  const transport = {
    run: vi.fn(async () => ({ kind: 'success' as const, text: '回答' })),
    close: vi.fn(async () => ({ kind: 'success' as const, text: '' })),
  }
  const store = new BubbleStore(transport, translate('en'))
  const sessionId = 'session-dock'

  await act(async () => root.render(React.createElement(BubbleDock, { store, sessionId, t: translate('en') })))
  expect(container.querySelector('.btw-dock')).toBeNull()

  // 1. 发送第 1 个气泡：自动展开
  await act(async () => { await store.ask(sessionId, '问题1') })
  const cards1 = container.querySelectorAll('.btw-bubble')
  expect(cards1).toHaveLength(1)
  expect(cards1[0]?.querySelector('.btw-actions button[aria-expanded="true"]')).not.toBeNull()

  // 2. 发送第 2 个气泡：第 1 个自动收起，第 2 个展开（直接断言 .btw-answer 视图可见性）
  await act(async () => { await store.ask(sessionId, '问题2') })
  const cards2 = container.querySelectorAll('.btw-bubble')
  expect(cards2).toHaveLength(2)
  expect(cards2[0]?.querySelector('.btw-actions button[aria-expanded="false"]')).not.toBeNull()
  expect(cards2[0]?.querySelector('.btw-answer')).toBeNull()
  expect(cards2[1]?.querySelector('.btw-actions button[aria-expanded="true"]')).not.toBeNull()
  expect(cards2[1]?.querySelector('.btw-answer')).not.toBeNull()

  // 3. 用户手动收起最新气泡 (第 2 个)，此时两个都收起，内容均不可见
  const collapseBtn2 = cards2[1]?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]')
  expect(collapseBtn2).not.toBeNull()
  await act(async () => collapseBtn2!.click())
  expect(container.querySelectorAll('.btw-actions button[aria-expanded="true"]')).toHaveLength(0)
  expect(container.querySelectorAll('.btw-answer')).toHaveLength(0)

  // 4. 发送第 3 个气泡：丢弃手动的收起，第 3 个稳定夺回展开焦点（验证第 1、2 项皆无 .btw-answer，第 3 项有）
  await act(async () => { await store.ask(sessionId, '问题3') })
  const cards3 = container.querySelectorAll('.btw-bubble')
  expect(cards3).toHaveLength(3)
  expect(cards3[0]?.querySelector('.btw-actions button[aria-expanded="false"]')).not.toBeNull()
  expect(cards3[0]?.querySelector('.btw-answer')).toBeNull()
  expect(cards3[1]?.querySelector('.btw-actions button[aria-expanded="false"]')).not.toBeNull()
  expect(cards3[1]?.querySelector('.btw-answer')).toBeNull()
  expect(cards3[2]?.querySelector('.btw-actions button[aria-expanded="true"]')).not.toBeNull()
  expect(cards3[2]?.querySelector('.btw-answer')).not.toBeNull()

  // 5. 用户手动展开第 1 个老气泡
  const expandBtn1 = cards3[0]?.querySelector<HTMLButtonElement>('button[aria-expanded="false"]')
  await act(async () => expandBtn1!.click())
  expect(cards3[0]?.querySelector('.btw-actions button[aria-expanded="true"]')).not.toBeNull()
  expect(cards3[2]?.querySelector('.btw-actions button[aria-expanded="false"]')).not.toBeNull()

  // 6. 发送第 4 个气泡：丢弃老气泡固定，第 4 个夺回展开焦点
  await act(async () => { await store.ask(sessionId, '问题4') })
  const cards4 = container.querySelectorAll('.btw-bubble')
  expect(cards4).toHaveLength(4)
  expect(cards4[0]?.querySelector('.btw-actions button[aria-expanded="false"]')).not.toBeNull()
  expect(cards4[3]?.querySelector('.btw-actions button[aria-expanded="true"]')).not.toBeNull()

  // 7. 用户在全收起状态下，关掉最新一条，上一条不应意外弹开
  // 先把第 4 条手动收起：
  const collapseBtn4 = cards4[3]?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]')
  await act(async () => collapseBtn4!.click())
  expect(container.querySelectorAll('.btw-actions button[aria-expanded="true"]')).toHaveLength(0)

  // 关闭第 4 个气泡：由于用户刚才选择的是全部收起，关闭后不应擅自把第 3 个弹开
  const closeBtn4 = cards4[3]?.querySelector<HTMLButtonElement>('button[aria-label="Close side question"]')
  await act(async () => closeBtn4!.click())
  const cardsAfterClose = container.querySelectorAll('.btw-bubble')
  expect(cardsAfterClose).toHaveLength(3)
  expect(container.querySelectorAll('.btw-actions button[aria-expanded="true"]')).toHaveLength(0)
})

it('BubbleDock 记住每个会话上次的展开/收起选择，重新进入时不再自动弹开', async () => {
  sessionStorage.removeItem('michengai.btw:view:v1')
  const t = translate('en')
  const store = new BubbleStore({
    run: vi.fn(async () => ({ kind: 'success' as const, text: '回答' })),
    close: vi.fn(async () => ({ kind: 'success' as const, text: '' })),
  }, t)
  const sessionId = 'session-persist-state'
  const show = async () => {
    await act(async () => root.render(React.createElement(BubbleDock, { store, sessionId, t })))
  }
  await show()
  await act(async () => { await store.ask(sessionId, '问题1') })
  const collapse = container.querySelector<HTMLButtonElement>('.btw-bubble button[aria-expanded="true"]')
  expect(collapse).not.toBeNull()
  await act(async () => collapse!.click())
  expect(container.querySelectorAll('.btw-answer')).toHaveLength(0)

  await act(async () => root.render(null))
  await show()
  expect(container.querySelectorAll('.btw-bubble')).toHaveLength(1)
  expect(container.querySelectorAll('.btw-answer')).toHaveLength(0)

  const expand = container.querySelector<HTMLButtonElement>('.btw-bubble button[aria-expanded="false"]')
  await act(async () => expand!.click())
  await act(async () => root.render(null))
  await show()
  expect(container.querySelector('.btw-answer')).not.toBeNull()
  await act(async () => { await store.dispose() })
})

it('旁问标题可手动重命名，折叠/展开后保留，并可用 Esc 取消', async () => {
  const t = translate('en')
  const store = new BubbleStore({
    run: vi.fn(async () => ({ kind: 'success' as const, text: '回答' })),
    close: vi.fn(async () => ({ kind: 'success' as const, text: '' })),
  }, t)
  const sessionId = 'session-rename-title'
  await store.ask(sessionId, '一个很长的问题原文')
  await act(async () => root.render(React.createElement(BubbleDock, { store, sessionId, t })))

  await click(t('action.renameTitle'))
  const field = container.querySelector<HTMLInputElement>('.btw-title-input')!
  expect(field.value).toBe('一个很长的问题原文')
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, '我的自定义标题')
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(async () => { enter(field) })
  expect(container.querySelector('.btw-title-input')).toBeNull()
  expect(container.querySelector('.btw-question')?.textContent).toBe('我的自定义标题')
  expect(store.getSnapshot()[0]?.title).toBe('我的自定义标题')

  const collapse = container.querySelector<HTMLButtonElement>('.btw-bubble button[aria-expanded="true"]')!
  await act(async () => collapse.click())
  expect(container.querySelector('.btw-question')?.textContent).toBe('我的自定义标题')

  const title = container.querySelector<HTMLElement>('.btw-question')!
  await act(async () => title.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })))
  const second = container.querySelector<HTMLInputElement>('.btw-title-input')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(second, '改到一半取消')
    second.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(async () => { second.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' })) })
  expect(container.querySelector('.btw-question')?.textContent).toBe('我的自定义标题')
  expect(store.getSnapshot()[0]?.title).toBe('我的自定义标题')
  await act(async () => { await store.dispose() })
})

it('复制失败显示可恢复错误，重试成功清除提示', async () => {
  const writeText = vi.fn().mockRejectedValueOnce(new Error('权限不足')).mockResolvedValueOnce(undefined)
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  await render()
  await click('Copy answer')
  expect(container.querySelector('[role="alert"]')?.textContent).toContain('Copy failed')
  await click('Copy answer')
  expect(container.querySelector('[role="alert"]')).toBeNull()
})

it('DOM 隔离：头部采用 div.btw-header 并使用 data-btw-phase，避免被宿主或主题宏规则 header 误伤', async () => {
  await render()
  // 关键断言 1：根节点不再使用易与宿主会话冲突的 data-phase，改用独立私有属性 data-btw-phase
  const bubble = container.querySelector('.btw-bubble')
  expect(bubble?.getAttribute('data-phase')).toBeNull()
  expect(bubble?.getAttribute('data-btw-phase')).toBe('done')

  // 关键断言 2：头部必须是普通 div 容器，严禁使用原生 header 语义标签（防止被 Codex UI [data-phase] header 宏规则误伤为独立云母胶囊）
  const header = container.querySelector('.btw-header')
  expect(header).not.toBeNull()
  expect(header?.tagName.toLowerCase()).toBe('div')
  expect(container.querySelector('header')).toBeNull()
})

const followUpField = () => container.querySelector<HTMLTextAreaElement>('.btw-followup textarea')!
const followUpButton = () => container.querySelector<HTMLButtonElement>('.btw-followup button')!
const fillFollowUp = async (text: string) => {
  const field = followUpField()
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, text)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
const enter = (field: HTMLElement, options: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Enter', ...options })
  field.dispatchEvent(event)
  return event
}

it('同一小窗一次按序贴回完成问答的原始 Markdown，独立复制保留；Enter 只追问本窗', async () => {
  const t = translate('zh')
  const initialQuestion = '原问题\n\n```text\n  问题中的例子\n```'
  const followUpQuestion = '    为什么？\n详说。 '
  const first = '**第一轮**\n\n![示意](https://example.com/a.png)'
  const second = '> 第二轮\n\n```ts\n  const code = "原样代码"\n```\n\n保留原始行尾  \r\n'
  let finish!: () => void
  const run = vi.fn<SideTransport['run']>().mockResolvedValueOnce({ kind: 'success', text: first })
    .mockImplementationOnce(() => new Promise(resolve => { finish = () => resolve({ kind: 'success', text: second }) }))
  const store = new BubbleStore({ run, close: async () => ({ kind: 'success', text: '' }) }, t)
  const followUp = vi.spyOn(store, 'followUp')
  const onInsert = vi.fn()
  const writeText = vi.fn(async () => {})
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  const hostEnter = vi.fn(), hostSubmit = vi.fn(), hostChange = vi.fn()
  await act(async () => root.render(React.createElement('form', {
    onKeyDown: hostEnter, onChange: hostChange,
    onSubmit: (event: React.FormEvent) => { event.preventDefault(); hostSubmit() },
  }, React.createElement('textarea', { id: 'main-draft', defaultValue: '主对话未发送的草稿' }),
  React.createElement(BubbleDock, { store, sessionId: 'main', t, onInsert }))))
  const main = container.querySelector<HTMLTextAreaElement>('#main-draft')!
  main.focus()
  const id = await act(async () => store.ask('main', initialQuestion, '  最初的引用\n'))
  const bubble = container.querySelector('.btw-bubble')!
  expect(document.activeElement).toBe(main)
  expect(container.querySelectorAll('form')).toHaveLength(1)
  expect(followUpField().placeholder).toBe(t('bubble.followUpPlaceholder'))
  expect(followUpButton().disabled).toBe(true)

  followUpField().focus()
  await fillFollowUp(followUpQuestion)
  for (const options of [{ shiftKey: true }, { isComposing: true }, { keyCode: 229 }]) {
    expect(enter(followUpField(), options).defaultPrevented).toBe(false)
  }
  expect(followUp).not.toHaveBeenCalled()
  await act(async () => { expect(enter(followUpField()).defaultPrevented).toBe(true) })
  expect(followUp).toHaveBeenCalledExactlyOnceWith(id, followUpQuestion)
  expect(container.querySelectorAll('.btw-bubble')).toHaveLength(1)
  expect(container.querySelector('.btw-bubble')).toBe(bubble)
  expect(bubble.querySelector('[role="status"]')?.textContent).toBe(t('status.answering'))
  expect(bubble.querySelector('blockquote')?.textContent).toBe('  最初的引用\n')
  expect(followUpField().value).toBe('')
  expect(document.activeElement).toBe(followUpField())
  await fillFollowUp('还没有发送的下一个问题')
  await act(async () => { enter(followUpField()); followUpButton().click() })
  expect(followUp).toHaveBeenCalledTimes(1)

  // 长回答滚动区之外只有一个小窗级操作；回答中也可以贴已经完成的上一轮。
  expect(bubble.querySelectorAll('.btw-insert')).toHaveLength(1)
  expect(bubble.querySelector('.btw-transcript .btw-insert')).toBeNull()
  const insert = bubble.querySelector<HTMLButtonElement>('.btw-header .btw-insert')!
  const firstRound = `【BTW 旁问记录】\n\n**问题**\n\n${initialQuestion}\n\n**回答**\n\n${first}`
  expect(insert.textContent).toBe('贴到主会话')
  await act(async () => { insert.click() })
  expect(onInsert).toHaveBeenCalledExactlyOnceWith(firstRound)
  expect(insert.textContent).toBe('已贴到草稿')

  await act(async () => { finish() })
  expect(followUpField().value).toBe('还没有发送的下一个问题')
  expect(followUpButton().disabled).toBe(false)
  expect(run).toHaveBeenCalledTimes(2)

  const turns = [...bubble.querySelectorAll('.btw-turn')]
  expect(turns.map(turn => turn.getAttribute('aria-label'))).toEqual([initialQuestion, followUpQuestion])
  expect(turns.map(turn => turn.querySelector('.btw-answer')?.textContent)).toEqual([expect.stringContaining('第一轮'), expect.stringContaining('第二轮')])
  expect(bubble.querySelectorAll('img')).toHaveLength(0)
  expect(bubble.querySelectorAll('.btw-insert')).toHaveLength(1)
  expect(bubble.querySelector('.btw-header .btw-insert')).toBe(insert)
  expect(insert.textContent).toBe('贴到主会话') // 新一轮已完成，不被上一份的短暂确认挡住。
  await act(async () => { insert.click(); insert.click() })
  expect(insert.textContent).toBe('已贴到草稿')
  expect(onInsert.mock.calls).toEqual([[firstRound], [`${firstRound}\n\n**问题**\n\n${followUpQuestion}\n\n**回答**\n\n${second}`]])
  expect(writeText).not.toHaveBeenCalled()
  for (const turn of turns) {
    const copy = turn.querySelector<HTMLButtonElement>(`button[aria-label="${t('action.copy')}"]`)!
    await act(async () => { copy.click() })
  }
  expect(writeText.mock.calls).toEqual([[first], [second]])
  expect(onInsert).toHaveBeenCalledTimes(2)
  expect(hostEnter).not.toHaveBeenCalled()
  expect(hostSubmit).not.toHaveBeenCalled()
  expect(hostChange).not.toHaveBeenCalled()
  expect(main.value).toBe('主对话未发送的草稿')
  await act(async () => { await store.dispose() })
})

it('未有完成问答时不提供贴回；首轮成功后折叠仍可贴回问题和答案', async () => {
  const t = translate('en'), onInsert = vi.fn()
  const initial = { id: 'thread', sessionId: 'main', question: 'One question', answer: '' }
  const show = async (state: Pick<Bubble, 'answer' | 'phase' | 'stopping'>, collapsed = false) => {
    await act(async () => root.render(React.createElement(BubbleView, {
      item: { ...initial, ...state }, t, close, collapsed, onToggleCollapse: close, onInsert,
    })))
  }
  for (const state of [
    { phase: 'answering', answer: 'partial' },
    { phase: 'error', answer: 'failure output' },
    { phase: 'closing', answer: 'late', stopping: true },
    { phase: 'done', answer: ' \n\t' },
  ] as const) {
    await show(state)
    expect(container.querySelector('.btw-insert')).toBeNull()
  }
  expect(onInsert).not.toHaveBeenCalled()
  await show({ phase: 'done', answer: 'One answer' }, true)
  expect(container.querySelector('.btw-transcript')).toBeNull()
  expect(container.querySelector(`button[aria-label="${t('action.copy')}"]`)).not.toBeNull()
  await click(t('action.insertAnswer'))
  expect(onInsert).toHaveBeenCalledExactlyOnceWith('[BTW side conversation]\n\n**Question**\n\nOne question\n\n**Answer**\n\nOne answer')
})

it('切会话和切换小窗后只贴点击时所属的已完成问答', async () => {
  const t = translate('en')
  const saved = (id: string, sessionId: string, question: string, answer: string): Bubble => ({ id, sessionId, question, answer, phase: 'done' })
  const transport = { run: vi.fn(), close: vi.fn() }
  const store = new BubbleStore(transport, t, [saved('threadA1', 'A', 'A1 question', 'A1 answer'), {
    ...saved('threadA2', 'A', 'A2 last question', 'A2 last answer'), history: [{ question: 'A2 first question', answer: 'A2 first answer' }],
  }, saved('threadB1', 'B', 'B1 question', 'B1 answer')])
  const append = vi.fn()
  const show = async (sessionId: string) => {
    await act(async () => root.render(React.createElement(BubbleDock, { store, t, sessionId, onInsert: text => append(sessionId, text) })))
  }
  await show('A')
  const [aFirst, aLast] = container.querySelectorAll<HTMLButtonElement>('.btw-header .btw-insert')
  expect(aFirst?.closest('.btw-bubble')?.querySelector('.btw-transcript')).toBeNull()
  await act(async () => aLast!.click())
  await show('B')
  expect(aLast?.isConnected).toBe(false)
  await act(async () => aLast!.click()) // A 的已卸载操作不能改 B 的草稿。
  await click(t('action.insertAnswer'))
  await show('A')
  expect(container.querySelectorAll('.btw-header .btw-insert')).toHaveLength(2)
  await act(async () => container.querySelector<HTMLButtonElement>('.btw-header .btw-insert')!.click())
  expect(append.mock.calls).toEqual([
    ['A', `${t('transcript.title')}\n\n**Question**\n\nA2 first question\n\n**Answer**\n\nA2 first answer\n\n**Question**\n\nA2 last question\n\n**Answer**\n\nA2 last answer`],
    ['B', `${t('transcript.title')}\n\n**Question**\n\nB1 question\n\n**Answer**\n\nB1 answer`],
    ['A', `${t('transcript.title')}\n\n**Question**\n\nA1 question\n\n**Answer**\n\nA1 answer`],
  ])
  expect(transport.run).not.toHaveBeenCalled()
  expect(transport.close).not.toHaveBeenCalled()
})

it('显式关闭失败仍保留先前成功的当前问答，不把关闭错误贴回', async () => {
  const t = translate('en'), onInsert = vi.fn()
  const cancel = vi.fn<SideTransport['close']>().mockResolvedValueOnce({ kind: 'error', text: 'offline' })
    .mockResolvedValue({ kind: 'success', text: '' })
  const store = new BubbleStore({ run: async () => ({ kind: 'success', text: 'finished' }), close: cancel }, t)
  await store.ask('main', 'completed question')
  await act(async () => root.render(React.createElement(BubbleDock, { store, sessionId: 'main', t, onInsert })))
  await click(t('action.close'))
  expect(container.querySelector('[role="alert"]')?.textContent).toContain('offline')
  await click(t('action.insertAnswer'))
  expect(onInsert).toHaveBeenCalledExactlyOnceWith(`${t('transcript.title')}\n\n**Question**\n\ncompleted question\n\n**Answer**\n\nfinished`)
  await act(async () => { await store.dispose() })
})

it('追问等待接收时拦住双击和回车连发；接收失败或折叠不丢草稿，可重新提交', async () => {
  const t = translate('en')
  const item: Bubble = { id: 'thread', sessionId: 'main', question: 'Q1', answer: 'A1', phase: 'done' }
  let reject!: (error: Error) => void
  const followUp = vi.fn<(question: string) => Promise<string>>()
    .mockImplementationOnce(() => new Promise((_resolve, no) => { reject = no }))
    .mockResolvedValueOnce(item.id)
  const show = async (collapsed: boolean) => {
    await act(async () => root.render(React.createElement(BubbleView, { item, t, close, collapsed, onToggleCollapse: close, onFollowUp: followUp })))
  }
  await show(false)
  await fillFollowUp('  ')
  await act(async () => { enter(followUpField()); followUpButton().click() })
  expect(followUp).not.toHaveBeenCalled()
  await fillFollowUp('  待重试问题  ')
  await act(async () => { enter(followUpField(), { repeat: true }) })
  expect(followUp).not.toHaveBeenCalled()
  followUpButton().focus()
  await act(async () => { followUpButton().click(); followUpButton().click(); enter(followUpField()) })
  expect(document.activeElement).toBe(followUpField())
  expect(followUp).toHaveBeenCalledExactlyOnceWith('  待重试问题  ')
  expect(followUpButton().disabled).toBe(true)
  expect(followUpField().readOnly).toBe(true)
  expect(followUpField().value).toBe('  待重试问题  ')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(t('status.preparingFollowUp'))
  await act(async () => { reject(new Error('已满，请稍后重试')) })
  expect(container.querySelector('[role="alert"]')?.textContent).toBe('已满，请稍后重试')
  await show(true)
  expect(followUpField()).toBeNull()
  expect(container.querySelector('button[aria-label="Copy answer"]')).not.toBeNull()
  await show(false)
  expect(followUpField().value).toBe('  待重试问题  ')
  await act(async () => followUpButton().click())
  expect(followUp.mock.calls).toEqual([['  待重试问题  '], ['  待重试问题  ']])
  expect(followUpField().value).toBe('')
  expect(container.querySelector('[role="alert"]')).toBeNull()
})

it('A→B→A 按窗恢复未发草稿和准入等待，失败不丢、成功只清该窗', async () => {
  const t = translate('en')
  let rejectCleanup!: () => void
  const close = vi.fn<SideTransport['close']>()
    .mockImplementationOnce(() => new Promise(resolve => { rejectCleanup = () => resolve({ kind: 'error', text: 'offline' }) }))
    .mockResolvedValue({ kind: 'success', text: '' })
  const store = new BubbleStore({ run: async () => ({ kind: 'success', text: 'answer' }), close }, t)
  const a = await store.ask('A', 'A?'), b = await store.ask('B', 'B?')
  const show = async (sessionId: string) => {
    await act(async () => root.render(React.createElement(BubbleDock, { key: sessionId, store, t, sessionId })))
  }
  await show('A')
  const published = vi.fn(), unsubscribe = store.subscribe(published)
  await fillFollowUp(' 草稿 A ')
  await show('B')
  expect(followUpField().value).toBe('')
  await fillFollowUp(' 草稿 B ')
  await show('A')
  expect(followUpField().value).toBe(' 草稿 A ')
  expect(published).not.toHaveBeenCalled()
  unsubscribe()

  await act(async () => followUpButton().click())
  await show('B')
  expect(followUpField().value).toBe(' 草稿 B ')
  expect(followUpField().readOnly).toBe(false)
  await show('A')
  expect(followUpField().value).toBe(' 草稿 A ')
  expect(followUpField().readOnly).toBe(true)
  expect(followUpButton().disabled).toBe(true)
  expect(container.querySelector('[role="status"]')?.textContent).toBe(t('status.preparingFollowUp'))
  await act(async () => { rejectCleanup() })
  expect(container.querySelector('[role="alert"]')?.textContent).toContain('offline')
  expect(followUpField().value).toBe(' 草稿 A ')
  await act(async () => followUpButton().click())
  expect(followUpField().value).toBe('')
  expect(store.getDraft(a)).toBeUndefined()
  await show('B')
  expect(followUpField().value).toBe(' 草稿 B ')
  await click(t('action.close'))
  expect(store.getDraft(b)).toBeUndefined()
  await act(async () => { await store.dispose() })
})

it('WebKit 输入法在 compositionend 后延迟到达的普通 Enter 不发送，之后手动回车仍可发送', async () => {
  const item: Bubble = { id: 'ime', sessionId: 'main', question: 'Q', answer: 'A', phase: 'done' }
  const followUp = vi.fn(async () => {})
  await act(async () => root.render(React.createElement(BubbleView, { item, t: translate('zh'), close, collapsed: false, onToggleCollapse: close, onFollowUp: followUp })))
  const field = followUpField()
  field.focus()
  const clock = vi.spyOn(performance, 'now').mockReturnValue(100)
  field.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
  await fillFollowUp('我还在写')
  // 即使浏览器没置 isComposing，正在选词时也必须保留它自己的确认键。
  expect(enter(field, { isComposing: false, keyCode: 13 }).defaultPrevented).toBe(false)
  field.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '写' }))
  clock.mockReturnValue(110)
  expect(enter(field, { isComposing: false, keyCode: 13 }).defaultPrevented).toBe(true)
  expect(followUp).not.toHaveBeenCalled()
  expect(field.value).toBe('我还在写')
  clock.mockReturnValue(200)
  await act(async () => { enter(field) })
  expect(followUp).toHaveBeenCalledExactlyOnceWith('我还在写')
})

it('贴回失败不假报成功并可重试；本轮执行失败保留旧回答，关闭失败时不能开启新轮', async () => {
  const t = translate('en')
  const followUp = vi.fn(async () => {})
  const hostEnter = vi.fn(), hostSubmit = vi.fn()
  const insert = vi.fn().mockImplementationOnce(() => { throw new Error('The editor is busy') })
    .mockImplementationOnce(() => { throw null }).mockImplementationOnce(() => {})
  const item: Bubble = { id: 'thread', sessionId: 'main', history: [{ question: 'one', answer: 'answer one' }], question: 'two', answer: 'failure output, not a successful answer', phase: 'error', error: 'request failed' }
  const show = async (overrides: Partial<Bubble> = {}) => {
    await act(async () => root.render(React.createElement('form', {
      onKeyDown: hostEnter, onKeyUp: hostEnter, onSubmit: (event: React.FormEvent) => { event.preventDefault(); hostSubmit() },
    }, React.createElement(BubbleView, {
      item: { ...item, ...overrides }, t, close, collapsed: false, onToggleCollapse: close, onFollowUp: followUp, onInsert: insert,
    }))))
  }
  await show()
  expect(container.querySelector('.btw-turn:last-child [role="alert"]')?.textContent).toBe('request failed')
  expect(followUpField().value).toBe('two')
  expect(followUpButton().disabled).toBe(false)
  const button = container.querySelector<HTMLButtonElement>('.btw-insert')!
  expect(button.type).toBe('button')
  await act(async () => {
    expect(enter(button).defaultPrevented).toBe(false)
    button.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'Enter' }))
    button.click()
  })
  expect(container.textContent).toContain('The editor is busy')
  expect(button.textContent).toBe(t('action.insertAnswer'))
  await act(async () => button.click())
  expect(container.textContent).toContain(t('error.insertAnswer'))
  await act(async () => button.click())
  expect(container.textContent).not.toContain(t('error.insertAnswer'))
  expect(button.textContent).toBe(t('action.insertedAnswer'))
  const completed = `${t('transcript.title')}\n\n**Question**\n\none\n\n**Answer**\n\nanswer one`
  expect(insert.mock.calls).toEqual([[completed], [completed], [completed]])
  expect(hostEnter).not.toHaveBeenCalled()
  expect(hostSubmit).not.toHaveBeenCalled()
  await fillFollowUp('edited retry')
  await act(async () => followUpButton().click())
  expect(followUp).toHaveBeenCalledExactlyOnceWith('edited retry')
  await show({ answer: '', error: 'close failed', closeFailed: true })
  expect(followUpField().readOnly).toBe(true)
  expect(followUpButton().disabled).toBe(true)
  await click(t('action.retryClose'))
  expect(close).toHaveBeenCalledOnce()
})

it('停止追问与关窗分流；重试停止后保留旧答案、原引用和可用的追问/贴回操作', async () => {
  const t = translate('en')
  let failStop!: () => void, lateAnswer!: () => void
  const run = vi.fn<SideTransport['run']>().mockResolvedValueOnce({ kind: 'success', text: 'first answer' })
    .mockImplementationOnce(() => new Promise(resolve => { lateAnswer = () => resolve({ kind: 'success', text: 'late answer from the stopped request' }) }))
  const cancel = vi.fn<SideTransport['close']>()
    .mockResolvedValueOnce({ kind: 'success', text: '' }) // 追问准入：上轮收尾已确认
    .mockImplementationOnce(() => new Promise(resolve => { failStop = () => resolve({ kind: 'error', text: 'offline' }) }))
    .mockResolvedValue({ kind: 'success', text: '' })
  const store = new BubbleStore({ run, close: cancel }, t)
  const stopThread = vi.spyOn(store, 'stop'), closeThread = vi.spyOn(store, 'close'), insert = vi.fn()
  const id = await store.ask('main', 'first question', 'original quote')
  await act(async () => root.render(React.createElement(BubbleDock, { store, t, sessionId: 'main', onInsert: insert })))
  const bubble = container.querySelector('.btw-bubble')!
  await fillFollowUp('next question')
  await act(async () => followUpButton().click())
  await click(t('action.stop'))
  expect(stopThread).toHaveBeenCalledExactlyOnceWith(id)
  expect(closeThread).not.toHaveBeenCalled()
  expect(bubble.querySelector('[role="status"]')?.textContent).toBe(t('status.stopping'))
  expect(bubble.querySelector<HTMLButtonElement>(`button[aria-label="${t('action.stop')}"]`)?.disabled).toBe(true)
  await click(t('action.insertAnswer'))
  expect(insert).toHaveBeenCalledExactlyOnceWith(`${t('transcript.title')}\n\n**Question**\n\nfirst question\n\n**Answer**\n\nfirst answer`)
  await act(async () => { failStop(); lateAnswer() })
  expect(bubble.querySelector('[role="alert"]')?.textContent).toBe(t('error.stop', { detail: 'offline' }))
  expect(bubble.textContent).not.toContain('late answer from the stopped request')
  expect(followUpField().readOnly).toBe(true)
  await click(t('action.retryStop'))
  expect(stopThread.mock.calls).toEqual([[id], [id]])
  expect(closeThread).not.toHaveBeenCalled()
  expect(container.querySelector('.btw-bubble')).toBe(bubble)
  expect(bubble.querySelector('[role="status"]')?.textContent).toBe(t('status.followUpStopped'))
  expect(bubble.querySelector('.btw-question')?.textContent).toBe('first question')
  expect(bubble.querySelector('.btw-answer')?.textContent).toBe('first answer')
  expect(bubble.querySelector('blockquote')?.textContent).toBe('original quote')
  await fillFollowUp('new draft')
  expect(followUpButton().disabled).toBe(false)
  expect(bubble.querySelector('.btw-insert')).not.toBeNull()
  await click(t('action.close'))
  expect(closeThread).toHaveBeenCalledExactlyOnceWith(id)
  expect(container.querySelector('.btw-bubble')).toBeNull()
})

it('只读子会话的已有窗口仍可查看复制，但不显示追问或没有编辑器的贴回操作', async () => {
  const t = translate('en')
  const store = new BubbleStore({ run: async () => ({ kind: 'success', text: 'existing answer' }), close: async () => ({ kind: 'success', text: '' }) }, t)
  await store.ask('child', 'existing question')
  await act(async () => root.render(React.createElement(BubbleDock, { store, t, sessionId: 'child', allowFollowUp: false })))
  expect(container.querySelector('.btw-answer')?.textContent).toBe('existing answer')
  expect(container.querySelector(`button[aria-label="${t('action.copy')}"]`)).not.toBeNull()
  expect(followUpField()).toBeNull()
  expect(container.querySelector('.btw-insert')).toBeNull()
  await click(t('action.close'))
  expect(container.querySelector('.btw-bubble')).toBeNull()
})
