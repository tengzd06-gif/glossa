import {
  TRANSLATE_PORT_NAME,
  type TranslateRequest,
  type TranslateSelectionCommand,
  type TranslateStreamEvent,
} from '../shared/types';
import { streamTranslate } from './translator';

chrome.action.onClicked.addListener(() => {
  void chrome.runtime.openOptionsPage();
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== 'translate-selection') {
    return;
  }
  void chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
    if (!tab?.id) {
      return;
    }
    const payload: TranslateSelectionCommand = { type: 'translate_selection' };
    void chrome.tabs.sendMessage(tab.id, payload).catch(() => {
      // 忽略 chrome:// 等未注入 content script 的标签页
    });
  });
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
      { text: request.text, context: request.context, pageTopic: request.pageTopic },
      {
        onChunk: (delta) => safePost({ type: 'chunk', delta }),
        onDone: () => safePost({ type: 'done' }),
        onError: (message) => safePost({ type: 'error', message }),
      },
      controller.signal,
    );
  });
});
