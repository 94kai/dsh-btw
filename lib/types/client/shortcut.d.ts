import type { BtwTranslate } from '../locales';
export declare const BTW_SHORTCUT_ID = "michengai-btw.ask";
interface ShortcutCommand {
    id: string;
    label(): string;
    aliases: readonly string[];
    defaults: Readonly<Record<string, {
        code: string;
        modifiers: readonly string[];
    }>>;
    regions: readonly ('page' | 'editable')[];
    modals: readonly string[];
    resolve(context: {
        source?: string;
        region: string;
        modal: string | null;
    }): {
        status: 'pass';
    } | {
        status: 'handled';
        run(): void;
    };
}
export interface ShortcutRegistry {
    register(command: ShortcutCommand): () => void;
}
/** Only a mounted dialog for the exact main conversation can own the shortcut. */
export declare function createShortcutTargets(): {
    register(sessionId: string, open: () => void): () => void;
    resolve(sessionId: string): (() => void) | undefined;
};
export declare function registerBtwShortcut(shortcuts: ShortcutRegistry, t: BtwTranslate, currentMainSession: () => string | undefined, targets: ReturnType<typeof createShortcutTargets>): () => void;
export {};
