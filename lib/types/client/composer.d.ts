import type { BtwTranslate } from '../locales';
interface DraftInput {
    state: {
        getSnapshot(): {
            draft: string;
            phase: string;
        };
    };
    focus?(): void;
    canInsertReferences?(): boolean;
}
/** 只追加正文，不把含引用芯片的语义草稿读成纯文本再整体替换。 */
export declare function appendTranscriptToDraft(input: DraftInput, transcript: string, append: (text: string) => 'applied' | 'preserved' | 'blocked', t: BtwTranslate): void;
export {};
