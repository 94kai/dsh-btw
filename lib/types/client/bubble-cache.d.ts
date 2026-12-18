import { type Bubble } from './bubbles';
type Cache = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export interface DockViewMemory {
    /** `null` means the user collapsed every bubble; otherwise the bubble they pinned open. */
    readonly id: string | null;
    readonly knownIds: readonly string[];
}
/** Restore only the manual expand/collapse choice; new bubbles still take focus as before. */
export declare function loadDockView(cache: Cache | undefined, sessionId: string): DockViewMemory | undefined;
export declare function saveDockView(cache: Cache | undefined, sessionId: string, memory: DockViewMemory): void;
/** 只用当前标签页；不跨标签页合并，也不在服务端另存旁聊记录。 */
export declare function tabStorage(): Cache | undefined;
/** 只从已完成文本重建窗口，不从存储中恢复执行状态或请求句柄。 */
export declare function loadCompletedBubbles(cache: Cache | undefined): Bubble[];
/** 只保存成功的问答。追问期间刷新，应回到最近一次完成的回答。 */
export declare function saveCompletedBubbles(cache: Cache | undefined, bubbles: readonly Bubble[]): void;
export {};
