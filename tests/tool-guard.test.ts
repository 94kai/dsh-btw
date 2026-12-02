import { describe, expect, it } from 'vitest'
import { createAnswerOnlyGuard, identityOfFromContext } from '../src/server/tool-guard'

const deprecated = () => { throw new Error('生产路径不应再读 snapshotEvents') }

it('投影身份拒绝旁问代理，不影响主任务或其他子代理', () => {
  const labels = new Set(['michengai-btw:owned'])
  const identityOf = (session: object) => (session as { label?: string }).label ? { label: (session as { label: string }).label } : null
  const guard = createAnswerOnlyGuard(labels, identityOf)
  const agent = (label: string) => ({ session: { label, snapshotEvents: deprecated } })
  const owned = agent('michengai-btw:owned')
  expect(guard({ agent: owned })).toContain('禁止执行任何工具')
  expect(guard({ agent: agent('other') })).toBeUndefined()
  expect(guard({})).toBeUndefined()
  labels.clear()
  expect(guard({ agent: owned })).toContain('禁止执行任何工具')
})

it('投影 last-wins 不把继承的旧描述当成当前旁问', () => {
  const guard = createAnswerOnlyGuard(new Set(['michengai-btw:owned']), () => ({ label: 'independent' }))
  expect(guard({ agent: { session: { snapshotEvents: deprecated } } })).toBeUndefined()
})

it('投影未解析到合法 label 时回退 snapshotEvents 拦截', () => {
  const session = { snapshotEvents: () => [{ type: 'subagent/descriptor', data: { label: 'michengai-btw:owned' } }] }
  const guard = createAnswerOnlyGuard(new Set(['michengai-btw:owned']), () => null)
  expect(guard({ agent: { session } })).toContain('禁止执行任何工具')
})

it('快照读取抛错时按 fail-open 放行，不把异常冒进工具执行链', () => {
  const guard = createAnswerOnlyGuard(new Set(['michengai-btw:owned']), () => null)
  const session = { snapshotEvents: () => { throw new Error('corrupt session log') } }
  expect(() => guard({ agent: { session } })).not.toThrow()
  expect(guard({ agent: { session } })).toBeUndefined()
})

it('ownId 凭会话或代理 ID 确定性拦截，脱钩生命周期时序与弱引用', () => {
  const guard = createAnswerOnlyGuard(new Set(['michengai-btw:owned']))
  const unregister = guard.ownId('child-123')
  expect(guard({ agent: { id: 'child-123' } })).toContain('禁止执行任何工具')
  expect(guard({ agent: { session: { header: { id: 'child-123' } } } })).toContain('禁止执行任何工具')
  expect(guard({ agent: { session: { id: 'child-123' } } })).toContain('禁止执行任何工具')
  expect(guard({ agent: { id: 'other' } })).toBeUndefined()
  unregister()
  expect(guard({ agent: { id: 'child-123' } })).toBeUndefined()
})

it('own 同时 claim agent 及其 session，避免代理对象引用变化导致漏拦', () => {
  const guard = createAnswerOnlyGuard(new Set(['michengai-btw:owned']))
  const session = {}
  const originalAgent = { session }
  guard.own(originalAgent)
  const wrappedAgent = { session }
  expect(guard({ agent: wrappedAgent })).toContain('禁止执行任何工具')
})

it('认领后不再读投影或 snapshotEvents', () => {
  let reads = 0
  const guard = createAnswerOnlyGuard(new Set(['michengai-btw:owned']), () => { reads += 1; return null })
  const agent = { session: { snapshotEvents: deprecated } }
  guard.own(agent)
  expect(guard({ agent })).toContain('禁止执行任何工具')
  expect(reads).toBe(0)
  expect(guard({ agent: { session: {} } })).toBeUndefined()
  expect(reads).toBe(1)
})

it('session/event 增量描述符不再读投影或 snapshotEvents', () => {
  let reads = 0
  const guard = createAnswerOnlyGuard(new Set(['michengai-btw:owned']), () => { reads += 1; return null })
  const session = { snapshotEvents: deprecated }
  const agent = { session }
  guard.recognize(session, { type: 'subagent/descriptor', data: { label: 'michengai-btw:owned' } })
  expect(guard({ agent })).toContain('禁止执行任何工具')
  expect(reads).toBe(0)
  expect(guard({ agent: { session: {} } })).toBeUndefined()
  expect(reads).toBe(1)
})

it('无关增量描述符不认领', () => {
  const guard = createAnswerOnlyGuard(new Set(['michengai-btw:owned']), () => null)
  const session = {}
  guard.recognize(session, { type: 'subagent/descriptor', data: { label: 'other' } })
  guard.recognize(session, { type: 'turn/start', data: {} })
  expect(guard({ agent: { session } })).toBeUndefined()
})

it('没有投影服务时仍可读 snapshotEvents', () => {
  const labels = new Set(['michengai-btw:owned'])
  const guard = createAnswerOnlyGuard(labels)
  const agent = (label: string) => ({ session: { snapshotEvents: () => [{ type: 'subagent/descriptor', data: { label } }] } })
  expect(guard({ agent: agent('michengai-btw:owned') })).toContain('禁止执行任何工具')
  expect(guard({ agent: agent('other') })).toBeUndefined()
})

it('从 sessionProjections.snapshot 读取 subagent 身份', () => {
  const snapshot = (session: object, keys: readonly ['subagent']) => {
    expect(keys).toEqual(['subagent'])
    return { values: { subagent: { label: (session as { id: string }).id } } }
  }
  const identityOf = identityOfFromContext({ get: (name: string) => name === 'sessionProjections' ? { snapshot } : undefined })
  expect(identityOf?.({ id: 'michengai-btw:owned' })).toEqual({ label: 'michengai-btw:owned' })
  expect(identityOfFromContext({ get: () => { throw new Error('missing') } })).toBeUndefined()
  expect(identityOfFromContext({ get: () => ({ snapshot: () => { throw new Error('bad session') } }) })?.({})).toBeNull()
})

describe('send_message 不因目标或白名单而放行', () => {
  const labels = new Set(['michengai-btw:owned'])
  const reply = { name: 'send_message', arguments: { agent_id: 'parent-1', message: '回答' } }

  it.each([
    ['旧版正确父会话 ID', { agent_id: 'parent-1' }],
    ['新版正确父会话 ID', { agent: 'parent-1' }],
    ['树根名', { agent: 'lead' }],
    ['直接父代理名', { agent: 'worker' }],
    ['其它代理', { agent: 'other' }],
    ['双字段一致', { agent: 'parent-1', agent_id: 'parent-1' }],
    ['双字段冲突', { agent: 'lead', agent_id: 'other' }],
    ['缺少目标', {}],
  ] as const)('空白名单拒绝 send_message（%s）', (_description, args) => {
    const guard = createAnswerOnlyGuard(labels)
    const agent = { session: { header: { id: 'child-1', parentSession: 'parent-1' } } }
    guard.own(agent)
    expect(guard({ agent, name: 'send_message', arguments: { ...args, message: '回答' } })).toContain('禁止执行任何工具')
  })

  it('仅凭预登记 ID 认领时同样拒绝发给正确父会话', () => {
    const guard = createAnswerOnlyGuard(labels)
    const unregister = guard.ownId('child-9')
    const agent = { id: 'child-9', session: { header: { id: 'child-9', parentSession: 'parent-1' } } }
    expect(guard({ agent, ...reply })).toContain('禁止执行任何工具')
    expect(guard({ agent, name: 'ops_bash' })).toContain('禁止执行任何工具')
    unregister()
    expect(guard({ agent, ...reply })).toBeUndefined()
  })

  it('快照回退认领时同样拒绝发给正确父会话并记住认领', () => {
    const activeLabels = new Set(labels)
    const guard = createAnswerOnlyGuard(activeLabels)
    const agent = {
      session: {
        header: { id: 'child-1', parentSession: 'parent-1' },
        snapshotEvents: () => [{ type: 'subagent/descriptor', data: { label: 'michengai-btw:owned' } }],
      },
    }
    expect(guard({ agent, ...reply })).toContain('禁止执行任何工具')
    activeLabels.clear()
    expect(guard({ agent, name: 'ops_bash' })).toContain('禁止执行任何工具')
  })

  it('即使未净化的白名单直接列出 send_message，也拒绝且不把它列为可用', () => {
    let allowed = ['send_message', ' send_message ', 'pele_draw']
    const guard = createAnswerOnlyGuard(labels, undefined, () => allowed)
    const agent = { session: { header: { id: 'child-1', parentSession: 'parent-1' } } }
    guard.own(agent)
    expect(guard({ agent, name: 'pele_draw' })).toBeUndefined()
    const denial = guard({ agent, ...reply })
    expect(denial).toContain('pele_draw')
    expect(denial).not.toContain('send_message')
    allowed = ['send_message']
    expect(guard({ agent, ...reply })).toContain('禁止执行任何工具')
  })

  it('已认领但没有父会话的旁问也无法调用 send_message', () => {
    const guard = createAnswerOnlyGuard(labels)
    const agent = { session: {} }
    guard.own(agent)
    expect(guard({ agent, ...reply })).toContain('禁止执行任何工具')
  })

  it('主会话和非旁问子代理不受影响，且不读取旁问白名单', () => {
    const guard = createAnswerOnlyGuard(labels, undefined, () => { throw new Error('不应为非旁问读取白名单') })
    const main = { session: { header: { id: 'parent-1' } } }
    const other = {
      session: {
        header: { id: 'other-1', parentSession: 'parent-1' },
        snapshotEvents: () => [{ type: 'subagent/descriptor', data: { label: 'other' } }],
      },
    }
    expect(guard({ agent: main, ...reply })).toBeUndefined()
    expect(guard({ agent: other, ...reply })).toBeUndefined()
    expect(guard({ agent: other, name: 'read_file' })).toBeUndefined()
  })
})
