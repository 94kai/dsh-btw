import type { Context } from '@deepseek-ai/cordis';
export declare const name = "michengai-btw";
export declare const inject: string[];
export { Config } from './server/settings';
/** 用现有父会话命令绑定授权，子会话记录交由 DSH 自身持久化。 */
export declare function apply(ctx: Context, config?: unknown): void;
