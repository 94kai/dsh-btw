import type { Context } from '@deepseek-ai/cordis';
import type { Agent } from '@deepseek-ai/dsh-agent';
import type { SessionId } from '@deepseek-ai/dsh-session';
import type { ChildRun } from './jobs';
interface PrivateResumeOptions {
    childId: SessionId;
    parentId: SessionId;
    /** The user's exact continuation text; restrictions are registered by protect(). */
    question: string;
    maxTokens: number;
    signal: AbortSignal;
    protect(agent: Agent): void;
}
/**
 * Own the original child for exactly one private turn. The caller must already
 * have authorized the exact parent/child pair. Never adopt a live Agent or use
 * managed delivery: the latter can post the answer back into the parent.
 */
export declare function resumePrivateChild(ctx: Context, options: PrivateResumeOptions): Promise<ChildRun>;
export {};
