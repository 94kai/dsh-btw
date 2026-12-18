/**
 * Whether this subagent activation is a BTW side conversation. New children use
 * BTW's dedicated fork provider; old children fall back to `fork` with BTW's
 * localized label. Other subagents (including ordinary `fork` ones) stay untouched.
 */
export declare function isBtwSideChild(provider: unknown, agent?: unknown): boolean;
