import React from 'react';
import { type Bubble, type BubbleStore } from './bubbles';
import type { BtwTranslate } from '../locales';
type InsertTranscript = (text: string) => void;
type FollowUp = (question: string) => Promise<unknown>;
type DraftStore = Pick<BubbleStore, 'getDraft' | 'setDraft'>;
export declare function BubbleView({ item, close, stop, t, collapsed, onToggleCollapse, onFollowUp, onInsert, onRename, drafts }: {
    item: Bubble;
    close: () => void;
    stop?: () => void;
    t: BtwTranslate;
    collapsed: boolean;
    onToggleCollapse: () => void;
    onFollowUp?: FollowUp;
    onInsert?: InsertTranscript;
    onRename?: (title: string | undefined) => void;
    drafts?: DraftStore;
}): React.JSX.Element;
export declare function BubbleDock({ store, sessionId, t, onInsert, allowFollowUp, layout, emptyContent }: {
    store: BubbleStore;
    sessionId: string;
    t: BtwTranslate;
    onInsert?: InsertTranscript;
    allowFollowUp?: boolean;
    layout?: 'dock' | 'panel';
    emptyContent?: React.ReactNode;
}): React.ReactNode;
export {};
