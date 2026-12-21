/** popup・content script・service workerの間でやり取りするメッセージ */
export type ExtensionMessage =
  | { type: 'START_AUTH' }
  | { type: 'CAPTURE_VISIBLE_TAB' }
  | { type: 'TOGGLE_COMMENTS'; enabled: boolean };

export interface ExtensionResponse {
  success: boolean;
  error?: string;
  dataUrl?: string;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** 受信したメッセージを検証する。未知の形式はnullにして呼び出し側で無視させる */
export function parseExtensionMessage(value: unknown): ExtensionMessage | null {
  if (!isRecord(value)) return null;
  switch (value.type) {
    case 'START_AUTH':
    case 'CAPTURE_VISIBLE_TAB':
      return { type: value.type };
    case 'TOGGLE_COMMENTS':
      return { type: 'TOGGLE_COMMENTS', enabled: Boolean(value.enabled) };
    default:
      return null;
  }
}

function parseExtensionResponse(value: unknown): ExtensionResponse {
  if (!isRecord(value)) return { success: false };
  return {
    success: value.success === true,
    ...(typeof value.error === 'string' ? { error: value.error } : {}),
    ...(typeof value.dataUrl === 'string' ? { dataUrl: value.dataUrl } : {}),
  };
}

/** service workerへメッセージを送り、応答を検証して返す */
export async function sendToBackground(
  message: ExtensionMessage
): Promise<ExtensionResponse> {
  return parseExtensionResponse(await chrome.runtime.sendMessage(message));
}
