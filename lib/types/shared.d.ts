export { MAX_HISTORY_LENGTH, MAX_HISTORY_TURNS, MAX_QUESTION_LENGTH, MAX_REFERENCE_LENGTH, MAX_TOTAL_QUOTES_LENGTH } from './limits';
import { type BtwLocale } from './locales';
export declare const RUN_COMMAND = "btw-run";
export declare const CLOSE_COMMAND = "btw-close";
export declare const QUERY_COMMAND = "btw-query";
export declare const INTERNAL_COMMANDS: readonly ["btw-run", "btw-close", "btw-query"];
export declare const JOB_ROUTE_PATH = "/api/michengai-btw/job";
export declare const DEFAULT_TIMEOUT_MS = 1800000;
export type SideJobState = 'running' | 'done' | 'not-found';
export interface SideJobStatus {
    state: SideJobState;
    result?: SideResult;
}
export interface SideTurn {
    question: string;
    answer: string;
}
export interface SideRequest {
    /** 单轮任务标识，用于查询或取消本轮。 */
    id: string;
    question: string;
    locale: BtwLocale;
    reference?: string;
    /** 同一窗口的稳定标识；旧客户端可不发送。 */
    threadId?: string;
    /** 仅续接已存在的子会话，不与 history 一起发送。 */
    resume?: true;
    history?: readonly SideTurn[];
}
export interface SideResult {
    kind: 'success' | 'error';
    text: string;
}
/** 只裁传输副本：倒序取最近非空问答，优先保留最近一问并摘录过长的答案；再往前只取放得下的整轮。 */
export declare function boundHistory(turns: readonly SideTurn[]): SideTurn[];
export declare function isSideId(value: unknown): value is string;
/** 内部命令使用结构化请求，身份始终由宿主会话提供。 */
export declare function parseRequest(raw: string): SideRequest;
/** 首问始终显式标明真正的问题，避免把引用、迁移历史或宿主转述误当用户的当前请求。 */
export declare function questionForRequest({ question, reference, history, locale }: Pick<SideRequest, 'question' | 'reference' | 'history' | 'locale'>): string;
