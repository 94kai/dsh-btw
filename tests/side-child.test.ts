import { describe, expect, it } from 'vitest'
import { CONTEXT_INCLUSIVE_FORK_PROVIDER } from '../src/server/inflight-seed'
import { isBtwSideChild } from '../src/server/side-child'

function child(label: string, provider = 'fork', extra: Record<string, unknown> = {}) {
  const descriptor = { type: 'subagent/descriptor', data: { mode: 'continuable', provider, label } }
  return {
    session: {
      header: { origin: 'subagent' },
      ownEvents: () => [descriptor],
      snapshotEvents: () => [descriptor],
      ...extra,
    },
  }
}

describe('BTW side-child recognition', () => {
  it('recognizes children from the dedicated BTW provider', () => {
    expect(isBtwSideChild(CONTEXT_INCLUSIVE_FORK_PROVIDER)).toBe(true)
  })

  it('recognizes legacy fork children by their localized BTW label', () => {
    expect(isBtwSideChild('fork', child('Side Question Expert'))).toBe(true)
    expect(isBtwSideChild('fork', child('旁问专家'))).toBe(true)
    expect(isBtwSideChild('fork', child('worker'))).toBe(false)
  })

  it('ignores inherited descriptors and ordinary agents', () => {
    const descriptor = { type: 'subagent/descriptor', data: { mode: 'continuable', provider: 'fork', label: '旁问专家' } }
    const inheritedOnly = {
      session: {
        header: { origin: 'subagent' },
        ownEvents: () => [],
        inheritedEventCount: 1,
        snapshotEvents: (from: number) => from === 1 ? [] : [descriptor],
      },
    }
    expect(isBtwSideChild('fork', inheritedOnly)).toBe(false)
    expect(isBtwSideChild('fork', {
      session: {
        header: { origin: 'main' },
        ownEvents: () => [descriptor],
      },
    })).toBe(false)
  })
})
