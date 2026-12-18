import { type SideResult, type SideTurn } from '../shared';
import { type BtwTranslate } from '../locales';
export declare const MAX_BUBBLES_PER_SESSION = 20;
export declare const MAX_THREAD_TURNS = 50;
export declare const MAX_BUBBLE_TITLE_LENGTH = 120;
export interface Bubble {
    /** 窗口标识跨轮稳定，不是追问的传输标识。 */
    id: string;
    sessionId: string;
    /** 用户手动设置的窗口标题；缺省时显示问题文本。 */
    title?: string;
    question: string;
    reference?: string;
    /** 仅此窗、当前轮之前已成功的问答原文。当前轮在 question / answer 中。 */
    history?: readonly SideTurn[];
    /** 窗口已有成功的原生子会话回答；旧缓存无此标记，首次追问可补种历史。 */
    nativeThread?: true;
    /** 当前轮成功后才写入。关闭失败时仍可贴回；主动停止的轮次不计入记录。 */
    answer: string;
    phase: 'answering' | 'done' | 'error' | 'closing';
    error?: string;
    closeFailed?: boolean;
    /** 正在停止追问（或停止失败待重试），确认后保留 history，而非关闭整个窗。 */
    stopping?: boolean;
    /** 最近一次保留下来的成功回答时间。追问准入、失败或回退不更新。 */
    lastAnsweredAt?: number;
}
export declare function completedTurns({ history, question, answer, phase, stopping, closeFailed, lastAnsweredAt }: Bubble): readonly SideTurn[];
export interface SideThread {
    threadId: string;
    resume?: true;
    history?: readonly SideTurn[];
}
export interface SideTransport {
    run(session: string, id: string, question: string, signal: AbortSignal, reference?: string, thread?: SideThread): Promise<SideResult>;
    close(session: string, id: string): Promise<SideResult>;
}
/** 宿主在进入 handler 前明确拒绝启动；没有后台任务需要清理。 */
export declare class SideRequestNotStartedError extends Error {
}
/** 可显示的问答与临时的请求身份分开：迟到的传输只可更新其所属的当前轮。 */
export declare class BubbleStore {
    private readonly transport;
    private readonly t;
    private snapshot;
    private readonly listeners;
    private readonly drafts;
    private readonly rounds;
    private readonly inFlight;
    private readonly admitting;
    private disposed;
    /** initial 来自外层已校验的已完成快照；不恢复在途状态，也不重放启动或关闭命令。 */
    constructor(transport: SideTransport, t?: BtwTranslate, initial?: readonly Bubble[]);
    getSnapshot: () => readonly Bubble[];
    subscribe: (listener: () => void) => (() => void);
    getDraft: (id: string) => string | undefined;
    setDraft: (id: string, text: string | undefined) => void;
    /** 只改窗口标题，不影响问答、历史或远端线程。 */
    rename(id: string, title: string | undefined): void;
    private validateQuestion;
    private checkCapacity;
    /** 返回已接收请求的标识；满额先等待旧气泡关闭，失败时拒绝且不发送新问题。 */
    ask(sessionId: string, question: string, reference?: string): Promise<string>;
    /** 接收后立即返回稳定的气泡标识；准入失败不改变已显示内容。 */
    followUp(bubbleId: string, question: string): Promise<string>;
    private startRound;
    private runRound;
    close(id: string): Promise<void>;
    /** 停止在途追问并回到最近一次成功回答；首问无可回退的问答，沿用关闭。 */
    stop(id: string): Promise<void>;
    private cancel;
    private confirmCleanup;
    private closeRound;
    dispose(): Promise<void>;
    private finishClose;
    private update;
    private publish;
}
