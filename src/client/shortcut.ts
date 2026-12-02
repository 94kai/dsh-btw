import type { BtwTranslate } from '../locales'

export const BTW_SHORTCUT_ID = 'michengai-btw.ask'

interface ShortcutCommand {
  id: string
  label(): string
  aliases: readonly string[]
  defaults: Readonly<Record<string, { code: string; modifiers: readonly string[] }>>
  regions: readonly ('page' | 'editable')[]
  modals: readonly string[]
  resolve(context: { source?: string; region: string; modal: string | null }):
    { status: 'pass' } | { status: 'handled'; run(): void }
}

export interface ShortcutRegistry {
  register(command: ShortcutCommand): () => void
}

/** Only a mounted dialog for the exact main conversation can own the shortcut. */
export function createShortcutTargets() {
  const targets = new Map<string, Set<() => void>>()
  return {
    register(sessionId: string, open: () => void): () => void {
      const entries = targets.get(sessionId) ?? new Set()
      targets.set(sessionId, entries)
      entries.add(open)
      return () => {
        entries.delete(open)
        if (!entries.size && targets.get(sessionId) === entries) targets.delete(sessionId)
      }
    },
    resolve(sessionId: string): (() => void) | undefined {
      const entries = targets.get(sessionId)
      // Do not guess when the same conversation is mounted in more than one pane.
      return entries?.size === 1 ? entries.values().next().value : undefined
    },
  }
}

export function registerBtwShortcut(
  shortcuts: ShortcutRegistry,
  t: BtwTranslate,
  currentMainSession: () => string | undefined,
  targets: ReturnType<typeof createShortcutTargets>,
): () => void {
  const macBinding = { code: 'KeyY', modifiers: ['primary', 'alt'] } as const
  const command: ShortcutCommand = {
    id: BTW_SHORTCUT_ID,
    label: () => `BTW · ${t('command.label')}`,
    aliases: ['btw', '/btw'],
    defaults: { 'web:macos': macBinding, 'desktop:macos': macBinding },
    regions: ['page', 'editable'],
    modals: [],
    resolve(context) {
      // Desktop can offer bindings to an owner even over modal/embedded/terminal input.
      if (context.modal !== null || (context.region !== 'page' && context.region !== 'editable')
        || context.source === 'iframe' || context.source === 'webview') return { status: 'pass' }
      const id = currentMainSession()
      const open = id && targets.resolve(id)
      if (!open) return { status: 'pass' }
      return { status: 'handled', run() {
        if (currentMainSession() === id && targets.resolve(id) === open) open()
      } }
    },
  }
  try { return shortcuts.register(command) }
  catch {
    // If this host rejects the default or already reserves it, keep a configurable
    // unbound action rather than overriding a binding or breaking /btw.
    try { return shortcuts.register({ ...command, defaults: {} }) }
    catch { return () => {} }
  }
}
