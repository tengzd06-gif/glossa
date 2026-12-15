import type { TranslateRequest, TranslateStreamEvent } from '../shared/types';
import { GlossaUI } from './ui';

const TRANSLATE_PORT_NAME = 'glossa_translate_port';
const MAX_SELECTION_LENGTH = 5000;

const ui = new GlossaUI();
let activePort: chrome.runtime.Port | null = null;
let selectionTimer: number | null = null;

function stopActiveTranslation(): void {
  if (activePort) {
    activePort.disconnect();
    activePort = null;
  }
}

function startTranslation(text: string, rect: DOMRect, context?: string): void {
  stopActiveTranslation();

  ui.showCard(rect, text, () => {
    stopActiveTranslation();
  });

  const port = chrome.runtime.connect({ name: TRANSLATE_PORT_NAME });
  activePort = port;

  port.onMessage.addListener((msg: unknown) => {
    if (activePort !== port) {
      return;
    }
    const event = msg as TranslateStreamEvent;
    if (event.type === 'chunk') {
      ui.appendTranslation(event.delta);
    } else if (event.type === 'error') {
      ui.setTranslationError(event.message);
      stopActiveTranslation();
    } else if (event.type === 'done') {
      stopActiveTranslation();
    }
  });

  port.onDisconnect.addListener(() => {
    if (activePort === port) {
      activePort = null;
    }
  });

  const payload: TranslateRequest = {
    type: 'translate',
    text,
    context,
  };
  port.postMessage(payload);
}

function handleSelectionCheck(): void {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    ui.hideTriggerIcon();
    return;
  }

  const selectedText = selection.toString().trim();
  if (selectedText.length < 2 || selectedText.length > MAX_SELECTION_LENGTH) {
    ui.hideTriggerIcon();
    return;
  }

  const range = selection.getRangeAt(0);
  const rect = range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    ui.hideTriggerIcon();
    return;
  }

  ui.showTriggerIcon(rect, () => {
    startTranslation(selectedText, rect);
  });
}

document.addEventListener('mouseup', (event) => {
  if (ui.isEventInside(event)) {
    return;
  }
  if (selectionTimer !== null) {
    window.clearTimeout(selectionTimer);
  }
  selectionTimer = window.setTimeout(() => {
    selectionTimer = null;
    handleSelectionCheck();
  }, 10);
});

document.addEventListener('mousedown', (event) => {
  if (ui.isEventInside(event)) {
    return;
  }
  ui.hideTriggerIcon();
  if (ui.isCardVisible()) {
    ui.hideCard();
    stopActiveTranslation();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    ui.hideTriggerIcon();
    if (ui.isCardVisible()) {
      ui.hideCard();
      stopActiveTranslation();
    }
  }
});
