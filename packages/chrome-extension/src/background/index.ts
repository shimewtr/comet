/**
 * Background Service Worker
 */
import { isRecord, parseExtensionMessage } from '../messages';

const AUTH_REFRESH_ALARM = 'comet-auth-refresh';

async function openAuthPage(active: boolean): Promise<void> {
  const stored = await chrome.storage.sync.get('webAppUrl');
  if (typeof stored.webAppUrl !== 'string' || !stored.webAppUrl) {
    throw new Error('Web app URL is not configured');
  }
  const authUrl = new URL('/auth/extension', stored.webAppUrl);
  authUrl.searchParams.set('extensionId', chrome.runtime.id);
  await chrome.tabs.create({ url: authUrl.toString(), active });
}

function scheduleAuthRefresh(expiresAt: number): void {
  void chrome.alarms.create(AUTH_REFRESH_ALARM, {
    when: Math.max(Date.now() + 60_000, expiresAt - 60_000),
  });
}

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    console.log('Comet: Extension installed');

    // 初期設定
    void chrome.storage.sync.set({
      enabled: true,
      websocketUrl: '',
    });
  } else if (details.reason === 'update') {
    console.log('Comet: Extension updated');
  }
});

chrome.runtime.onMessage.addListener(
  (message: unknown, sender, sendResponse) => {
    const request = parseExtensionMessage(message);
    if (request?.type === 'START_AUTH') {
      void openAuthPage(true)
        .then(() => sendResponse({ success: true }))
        .catch((error: unknown) =>
          sendResponse({
            success: false,
            error:
              error instanceof Error
                ? error.message
                : 'Failed to start authentication',
          })
        );
      return true;
    }

    if (request?.type !== 'CAPTURE_VISIBLE_TAB') return false;

    if (!sender.tab?.windowId) {
      sendResponse({ success: false, error: 'Active tab is unavailable' });
      return false;
    }

    chrome.tabs.captureVisibleTab(
      sender.tab.windowId,
      { format: 'jpeg', quality: 65 },
      (dataUrl) => {
        const error = chrome.runtime.lastError;
        if (error || !dataUrl) {
          sendResponse({
            success: false,
            error: error?.message ?? 'Capture failed',
          });
        } else {
          sendResponse({ success: true, dataUrl });
        }
      }
    );
    return true;
  }
);

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== AUTH_REFRESH_ALARM) return;
  void openAuthPage(false).catch((error) => {
    console.warn('Comet: Failed to refresh authentication ticket:', error);
  });
});

/**
 * 認証済みのComet Webから短命チケットを受け取る。
 * manifest上は任意のHTTPS originを許可するが、保存済みWebアプリと
 * 完全に同じoriginからのメッセージだけを受理する。
 */
chrome.runtime.onMessageExternal.addListener(
  (message: unknown, sender, sendResponse) => {
    if (!isRecord(message) || message.type !== 'COMET_AUTH_TOKEN') return false;
    const { token, expiresAt } = message;

    void (async () => {
      try {
        const stored = await chrome.storage.sync.get('webAppUrl');
        if (typeof stored.webAppUrl !== 'string') {
          throw new Error('Web app URL is not configured');
        }
        const expectedOrigin = new URL(stored.webAppUrl).origin;
        const senderOrigin = sender.url ? new URL(sender.url).origin : '';
        if (!expectedOrigin || senderOrigin !== expectedOrigin) {
          throw new Error('Unexpected authentication origin');
        }
        if (
          typeof token !== 'string' ||
          token.length < 20 ||
          typeof expiresAt !== 'number' ||
          expiresAt <= Date.now()
        ) {
          throw new Error('Invalid authentication ticket');
        }
        await chrome.storage.local.set({
          authToken: token,
          authTokenExpiresAt: expiresAt,
        });
        scheduleAuthRefresh(expiresAt);
        sendResponse({ success: true });
        if (sender.tab?.id && sender.tab.active === false) {
          setTimeout(() => void chrome.tabs.remove(sender.tab!.id!), 500);
        }
      } catch (error) {
        console.error('Comet: Failed to accept authentication ticket:', error);
        sendResponse({
          success: false,
          error:
            error instanceof Error ? error.message : 'Authentication failed',
        });
      }
    })();
    return true;
  }
);
