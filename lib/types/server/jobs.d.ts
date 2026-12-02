import { DEFAULT_TIMEOUT_MS, type SideJobStatus, type SideResult } from '../shared';
export { DEFAULT_TIMEOUT_MS };
import { type BtwLocale } from '../locales';
export interface ChildResult {
    stopReason: string;
    output: readonly {
        type: string;
        text?: string;
    }[];
}
export interface ChildRun {
    result: Promise<ChildResult>;
    dispose(): Promise<void>;
}
export interface ChildRequest {
    scope: string;
    id: string;
    question: string;
    signal: AbortSignal;
    context?: unknown;
    locale: BtwLocale;
    thread?: SideThread;
}
export type StartChild = (request: ChildRequest) => Promise<ChildRun>;
export interface SideThread {
    id: string;
    /** This window already received a result from its durable child. Never recreate a missing log. */
    resume: boolean;
    /** Only the new turn, without any references or legacy transcript used to seed a new child. */
    question: string;
}
interface JobOptions {
    cleanupTimeoutMs?: number;
    onError?: (error: Error) => void;
    /** 卸载后所有实际资源均释放时调用；用于释放执行保护。 */
    onIdle?: () => void | Promise<void>;
}
/** 清洗模型可能因上下文 toolcall 惯性残留的裸露工具调用标记与代码块伪影，保留纯文字回答 */
export declare function sanitizeModelAnswer(raw: string): string;
/** 管理逐轮任务；每个小窗同一时刻只允许一轮，包括资源清理。 */
export declare class SideJobs {
    private readonly start;
    private readonly timeoutMs;
    private readonly options;
    private readonly jobs;
    private readonly retired;
    private readonly completed;
    private disposed;
    private idleNotified;
    constructor(start: StartChild, timeoutMs?: number, options?: JobOptions);
    get size(): number;
    ask(scope: string, id: string, question: string, signal?: AbortSignal, context?: unknown, locale?: BtwLocale, thread?: SideThread): Promise<SideResult>;
    query(scope: string, id: string): SideJobStatus;
    /** 关闭可先于启动到达；短期墓碑阻止网络乱序重新启动请求。 */
    close(scope: string, id: string): Promise<SideResult>;
    dispose(): Promise<void>;
    private execute;
    private cleanup;
    private cleanupLater;
    private interruptible;
    private bounded;
    private release;
    private report;
    private notifyIdle;
    private retire;
    private prune;
}
