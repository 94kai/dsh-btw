import { type Bubble } from './bubbles';
type Cache = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
/** 只用当前标签页；不跨标签页合并，也不在服务端另存旁聊记录。 */
export declare function tabStorage(): Cache | undefined;
/** 只从已完成文本重建窗口，不从存储中恢复执行状态或请求句柄。 */
export declare function loadCompletedBubbles(cache: Cache | undefined): Bubble[];
/** 只保存成功的问答。追问期间刷新，应回到最近一次完成的回答。 */
export declare function saveCompletedBubbles(cache: Cache | undefined, bubbles: readonly Bubble[]): void;
export {};
