import React from 'react'
import { Context, Service } from '@deepseek-ai/cordis'
import { afterEach, expect, it, vi } from 'vitest'
import * as clientPlugin from '../src/client/index'
import type { BubbleStore } from '../src/client/bubbles'
import { translate } from '../src/locales'
import { hostLocaleRuntime } from './host-client-fixtures'

afterEach(() => vi.unstubAllGlobals())

interface Registration {
  name: string
  id?: string
  key?: string
  component: unknown
}

function childrenOf(element: React.ReactElement): React.ReactElement[] {
  return React.Children.toArray((element as React.ReactElement<{ children?: React.ReactNode }>).props.children) as React.ReactElement[]
}

it('宿主提供右栏时注册旁问面板、在新建旁问时打开右栏，并保留无右栏宿主的 dock 回退', async () => {
  const registered: Registration[] = []
  const openTabIn = vi.fn()
  const tabDefinitions: unknown[] = []
  const ctx = new Context()
  const commandUi = {
    candidates: async () => [],
    dispatch: () => ({}),
    matchSpace: () => ({}),
    matchEnter: async () => ({}),
    execute: async () => ({}),
  }
  vi.stubGlobal('window', {
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    localStorage: { getItem: () => null, setItem: () => {} },
  })
  vi.stubGlobal('document', {
    createElement: () => ({ dataset: {}, textContent: '', remove: () => {} }),
    head: { append: () => {} },
    documentElement: { append: () => {} },
  })
  class Remote extends Service {
    constructor(context: Context) { super(context, 'remote') }
    get commands() { return commandUi }
  }
  ctx.provide('sessions', { scope: () => ctx, binding: () => undefined })
  ctx.provide('conversation', { input: { for: () => ({}) } })
  ctx.provide('slots', {
    inject: (_name: string, callback: () => () => void) => callback(),
    register: (options: Omit<Registration, 'component'>, component: unknown) => {
      registered.push({ ...options, component })
      return () => {}
    },
  })
  ctx.provide('commandUi', commandUi)
  ctx.provide('remote.commands', { execute: vi.fn() })
  ctx.provide('locale', new (hostLocaleRuntime())(ctx))
  ctx.provide('sidebarRight', { openTabIn })
  ctx.provide('sidebarRightTabs', {
    register: (definition: unknown) => { tabDefinitions.push(definition); return () => {} },
  })
  new Remote(ctx)
  const plugin = ctx.plugin(clientPlugin)
  try {
    await plugin.await()
    await new Promise(resolve => setImmediate(resolve))

    const definition = tabDefinitions[0] as {
      id: string; kind: string; guide: Array<{ id: string; title: () => string }>
    }
    expect(definition).toMatchObject({ id: '@michengai/dsh-btw', kind: 'btw' })
    expect(definition.guide[0]).toMatchObject({ id: 'btw' })
    expect(definition.guide[0]!.title()).toBe(translate('en')('command.label'))

    const body = registered.find(entry => entry.name === 'sidebar.right.pane.tab')
    const title = registered.find(entry => entry.name === 'sidebar.right.pane.tab.title')
    expect(body?.key).toBe('@michengai/dsh-btw')
    expect(title?.key).toBe('@michengai/dsh-btw')

    // The panel body is a session-scoped component; inspect the BubbleDock it creates.
    const panel = (body!.component as (props: unknown) => React.ReactElement)({ sessionId: 'main', t: translate() })
    const panelChild = childrenOf(panel)[0] as React.ReactElement<{ store: BubbleStore; layout: string }>
    expect(panelChild.type).toBeTypeOf('function')
    expect(panelChild.props.layout).toBe('panel')
    const store = panelChild.props.store
    await store.ask('main', '旁问问题')
    expect(openTabIn).toHaveBeenCalledWith('main', 'btw')

    // With a right sidebar available, the composer dock keeps only SelectionAsk.
    const dock = registered.find(entry => entry.name === 'conversation.input.dock')!.component as (props: unknown) => React.ReactElement
    const dockChildren = childrenOf(dock({
      session: { sessionId: 'main', subagent: null },
      t: translate(),
      useAccess: () => true,
    }))
    expect(dockChildren.some(node => (node.type as { name?: string }).name === 'BubbleDock')).toBe(false)
    await store.dispose()
  } finally {
    await plugin.dispose()
    await ctx.fiber.dispose()
  }
})

it('没有右栏服务的旧宿主仍在输入框上方渲染 BubbleDock', async () => {
  const registered: Registration[] = []
  const ctx = new Context()
  const commandUi = { candidates: async () => [], dispatch: () => ({}), matchSpace: () => ({}), matchEnter: async () => ({}), execute: async () => ({}) }
  vi.stubGlobal('window', { sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }, localStorage: { getItem: () => null, setItem: () => {} } })
  vi.stubGlobal('document', { createElement: () => ({ dataset: {}, textContent: '', remove: () => {} }), head: { append: () => {} }, documentElement: { append: () => {} } })
  class Remote extends Service {
    constructor(context: Context) { super(context, 'remote') }
    get commands() { return commandUi }
  }
  ctx.provide('sessions', { scope: () => ctx, binding: () => undefined })
  ctx.provide('conversation', { input: { for: () => ({}) } })
  ctx.provide('slots', {
    inject: (_name: string, callback: () => () => void) => callback(),
    register: (options: Omit<Registration, 'component'>, component: unknown) => { registered.push({ ...options, component }); return () => {} },
  })
  ctx.provide('commandUi', commandUi)
  ctx.provide('remote.commands', { execute: vi.fn() })
  ctx.provide('locale', new (hostLocaleRuntime())(ctx))
  new Remote(ctx)
  const plugin = ctx.plugin(clientPlugin)
  try {
    await plugin.await()
    const dock = registered.find(entry => entry.name === 'conversation.input.dock')!.component as (props: unknown) => React.ReactElement
    const children = childrenOf(dock({ session: { sessionId: 'main', subagent: null }, t: translate(), useAccess: () => true }))
    expect(children.some(node => (node.type as { name?: string }).name === 'BubbleDock')).toBe(true)
  } finally {
    await plugin.dispose()
    await ctx.fiber.dispose()
  }
})
