import React from 'react';
import type { BubbleStore } from './bubbles';
import type { BtwTranslate } from '../locales';
interface DraftInput {
    state: {
        getSnapshot(): {
            draft: string;
        };
    };
    setDraft(text: string): void;
    focus?(): void;
    notify?(level: 'info' | 'error', text: string): void;
    insertQuote?(text: string): boolean;
}
/** 正文选区浮层不抢选区；划词和快捷键旁问共用 Modal。 */
export declare function SelectionAsk(props: {
    store: BubbleStore;
    sessionId: string;
    t: BtwTranslate;
    input?: DraftInput;
    registerShortcutOpen?: (sessionId: string, open: () => void) => () => void;
}): React.JSX.Element;
export {};
