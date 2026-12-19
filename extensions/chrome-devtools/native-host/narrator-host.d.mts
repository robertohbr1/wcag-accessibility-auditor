export interface NarratorHostCommandMessage {
  action: 'status' | 'start' | 'stop' | 'toggle' | string;
}

export interface NarratorHostCommandResult {
  ok: boolean;
  action?: string;
  running: boolean;
  error?: string;
}

export type NarratorExecFn = (
  file: string,
  args: string[],
) => Promise<{ stdout: string; stderr: string }>;

export function encodeNativeMessage(payload: Record<string, unknown>): Buffer;
export function decodeNativeMessages(buffer: Buffer): {
  messages: unknown[];
  remaining: Buffer;
};
export function handleNarratorCommand(
  message: NarratorHostCommandMessage,
  execFn?: NarratorExecFn,
  platform?: string,
): Promise<NarratorHostCommandResult>;
