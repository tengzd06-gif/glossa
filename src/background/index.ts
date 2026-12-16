import {
  TRANSLATE_PORT_NAME,
  type CaptureVisibleTabRequest,
  type CaptureVisibleTabResponse,
  type StartRegionCaptureCommand,
  type TranslateRequest,
  type TranslateSelectionCommand,
  type TranslateStreamEvent,
} from '../shared/types';
import { streamTranslate } from './translator';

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
  const request = msg as Partial<CaptureVisibleTabRequest> | null;
  if (request?.type !== 'capture_visible_tab') {
    return;
  }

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
