import type { GlossaConfig, TranslateRequest, TranslateStreamEvent } from '../shared/types';
import {
  extractParagraphWithContext,
  extractSelectionContext,
  findEnclosingBlock,
} from './context';
import { GlossaUI } from './ui';

const TRANSLATE_PORT_NAME = 'glossa_translate_port';
const CONFIG_STORAGE_KEY = 'glossa_config';
const MAX_TEXT_LENGTH = 5000;

const ui = new GlossaUI();
let activePort: chrome.runtime.Port | null = null;
let selectionTimer: number | null = null;
let altClickEnabled = true;

function loadAltClickSetting(): void {
  void chrome.storage.local.get(CONFIG_STORAGE_KEY).then((result) => {
    const saved = (result[CONFIG_STORAGE_KEY] ?? {}) as Partial<GlossaConfig>;
    if (typeof saved.altClickEnabled === 'boolean') {
      altClickEnabled = saved.altClickEnabled;
    }
  });
}

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local' || !changes[CONFIG_STORAGE_KEY]) {
    return;
  }
  const next = changes[CONFIG_STORAGE_KEY].newValue as Partial<GlossaConfig> | undefined;
  if (typeof next?.altClickEnabled === 'boolean') {
    altClickEnabled = next.altClickEnabled;
  }
});

loadAltClickSetting();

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
  if (selectedText.length < 2 || selectedText.length > MAX_TEXT_LENGTH) {
    ui.hideTriggerIcon();
    return;
  }

  const range = selection.getRangeAt(0);
  const rect = range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    ui.hideTriggerIcon();
    return;
  }

  const context = extractSelectionContext(range);
  ui.showTriggerIcon(rect, () => {
    startTranslation(selectedText, rect, context);
  });
}

document.addEventListener('mouseup', (event) => {
  if (ui.isEventInside(event) || event.altKey) {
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

function isAltTranslateGesture(event: MouseEvent): boolean {
  return (
    altClickEnabled &&
    event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey
  );
}

function isEditableOrFormTarget(target: Node): boolean {
  return (
    target instanceof HTMLElement &&
    (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable)
  );
}

window.addEventListener(
  'mousedown',
  (event) => {
    if (!isAltTranslateGesture(event) || ui.isEventInside(event)) {
      return;
    }
    const target = event.target;
    if (!(target instanceof Node) || isEditableOrFormTarget(target)) {
      return;
    }
    const element = target instanceof HTMLElement ? target : target.parentElement;
    if (element?.closest('a[href]') && findEnclosingBlock(target)) {
      event.preventDefault();
    }
  },
  true,
);

window.addEventListener(
  'click',
  (event) => {
    if (!isAltTranslateGesture(event) || ui.isEventInside(event)) {
      return;
    }

    const target = event.target;
    if (!(target instanceof Node) || isEditableOrFormTarget(target)) {
      return;
    }

    const block = findEnclosingBlock(target);
    if (!block) {
      return;
    }

    const { text, context } = extractParagraphWithContext(block);
    if (text.length < 2 || text.length > MAX_TEXT_LENGTH) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    window.getSelection()?.removeAllRanges();
    startTranslation(text, block.getBoundingClientRect(), context);
  },
  true,
);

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
