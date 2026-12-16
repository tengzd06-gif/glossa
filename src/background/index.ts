import {
  TRANSLATE_PORT_NAME,
  type CaptureVisibleTabRequest,
  type CaptureVisibleTabResponse,
  type SessionGlossaryEntry,
  type SessionGlossaryMessage,
  type SessionGlossaryResponse,
  type StartRegionCaptureCommand,
  type TranslateRequest,
  type TranslateSelectionCommand,
  type TranslateStreamEvent,
} from '../shared/types';
import { getStoredConfig, streamTranslate } from './translator';

const SESSION_GLOSSARY_KEY = 'glossa_session_glossary';
const MAX_ENTRIES_PER_HOST = 50;

type SessionGlossaryMap = Record<string, SessionGlossaryEntry[]>;

async function getSessionGlossary(hostname: string): Promise<SessionGlossaryEntry[]> {
  const config = await getStoredConfig();
  if (!config.sessionGlossaryEnabled || !hostname) {
    return [];
  }
  const result = await chrome.storage.session.get(SESSION_GLOSSARY_KEY);
  const map = (result[SESSION_GLOSSARY_KEY] ?? {}) as SessionGlossaryMap;
  return Array.isArray(map[hostname]) ? map[hostname] : [];
}

async function addSessionGlossaryEntry(
  hostname: string,
  term: string,
  gloss: string,
): Promise<void> {
  const config = await getStoredConfig();
  if (!config.sessionGlossaryEnabled || !hostname || !term || !gloss) {
    return;
  }
  const result = await chrome.storage.session.get(SESSION_GLOSSARY_KEY);
  const map = (result[SESSION_GLOSSARY_KEY] ?? {}) as SessionGlossaryMap;
  const existing = Array.isArray(map[hostname]) ? map[hostname] : [];
  const termKey = term.toLowerCase();
  const filtered = existing.filter((item) => item.term.toLowerCase() !== termKey);
  filtered.push({ term, gloss });
  map[hostname] = filtered.slice(-MAX_ENTRIES_PER_HOST);
  await chrome.storage.session.set({ [SESSION_GLOSSARY_KEY]: map });
}

async function clearSessionGlossary(): Promise<void> {
  await chrome.storage.session.remove(SESSION_GLOSSARY_KEY);
}

chrome.action.onClicked.addListener(() => {
  void chrome.runtime.openOptionsPage();
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== 'translate-selection' && command !== 'capture-region') {
    return;
  }
  void chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
    if (!tab?.id) {
      return;
    }
    if (command === 'translate-selection') {
      const payload: TranslateSelectionCommand = { type: 'translate_selection' };
      void chrome.tabs.sendMessage(tab.id, payload).catch(() => {
        // 忽略 chrome:// 等未注入 content script 的标签页
      });
      return;
    }
    const payload: StartRegionCaptureCommand = { type: 'start_region_capture' };
    void chrome.tabs.sendMessage(tab.id, payload, { frameId: 0 }).catch(() => {
      // 忽略受限标签页
    });
  });
});

chrome.runtime.onMessage.addListener((msg: unknown, sender, sendResponse) => {
  const request = msg as Partial<CaptureVisibleTabRequest | SessionGlossaryMessage> | null;
  if (!request?.type) {
    return;
  }

  if (request.type === 'capture_visible_tab') {
    const windowId = sender.tab?.windowId ?? chrome.windows.WINDOW_ID_CURRENT;
    void chrome.tabs
      .captureVisibleTab(windowId, { format: 'png' })
      .then((dataUrl) => {
        const response: CaptureVisibleTabResponse = { ok: true, dataUrl };
        sendResponse(response);
      })
      .catch((err) => {
        const detail = err instanceof Error ? err.message : String(err);
        const response: CaptureVisibleTabResponse = {
          ok: false,
          message: `截取当前标签页失败：${detail}`,
        };
        sendResponse(response);
      });
    return true;
  }

  if (request.type === 'session_glossary_get' && typeof request.hostname === 'string') {
    void getSessionGlossary(request.hostname).then((entries) => {
      const response: SessionGlossaryResponse = { entries };
      sendResponse(response);
    });
    return true;
  }

  if (
    request.type === 'session_glossary_add' &&
    typeof request.hostname === 'string' &&
    typeof request.term === 'string' &&
    typeof request.gloss === 'string'
  ) {
    void addSessionGlossaryEntry(request.hostname, request.term, request.gloss).then(() => {
      sendResponse({ ok: true });
    });
    return true;
  }

  if (request.type === 'session_glossary_clear') {
    void clearSessionGlossary().then(() => {
      sendResponse({ ok: true });
    });
    return true;
  }
});

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== TRANSLATE_PORT_NAME) {
    return;
  }

  let activeController: AbortController | null = null;
  let disconnected = false;

  const safePost = (event: TranslateStreamEvent): void => {
    if (!disconnected) {
      port.postMessage(event);
    }
  };

  port.onDisconnect.addListener(() => {
    disconnected = true;
    activeController?.abort();
    activeController = null;
  });

  port.onMessage.addListener((msg: unknown) => {
    const request = msg as Partial<TranslateRequest> | null;
    if (!request || request.type !== 'translate' || typeof request.text !== 'string') {
      return;
    }

    activeController?.abort();
    const controller = new AbortController();
    activeController = controller;

    void streamTranslate(
      {
        text: request.text,
        context: request.context,
        pageTopic: request.pageTopic,
        imageDataUrl: request.imageDataUrl,
        useRefineModel: request.useRefineModel,
      },
      {
        onChunk: (delta) => safePost({ type: 'chunk', delta }),
        onDone: () => safePost({ type: 'done' }),
        onError: (message) => safePost({ type: 'error', message }),
      },
      controller.signal,
    );
  });
});
