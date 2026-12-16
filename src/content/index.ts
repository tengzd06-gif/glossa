import type {
  GlossaConfig,
  SessionGlossaryMessage,
  SessionGlossaryResponse,
  StartRegionCaptureCommand,
  TranslateRequest,
  TranslateSelectionCommand,
  TranslateStreamEvent,
} from '../shared/types';
import { startRegionCapture } from './capture';
import {
  extractPageTopic,
  extractParagraphWithContext,
  extractSelectionContext,
  findEnclosingBlock,
} from './context';
import { applySessionGlossary, recordAndAnnotateGloss } from './gloss';
import { GlossaUI, type AnchorRectSource, type CardSourceContent } from './ui';

const TRANSLATE_PORT_NAME = 'glossa_translate_port';
const CONFIG_STORAGE_KEY = 'glossa_config';
const MAX_TEXT_LENGTH = 5000;

const ui = new GlossaUI();
let activePort: chrome.runtime.Port | null = null;
let selectionTimer: number | null = null;
let altClickEnabled = true;
let sessionGlossaryEnabled = false;
let hasRefineModel = false;
let lastUrl = window.location.href;
let spaHydrateTimer: number | null = null;
let lastMouseUpPoint: { x: number; y: number } | null = null;
let lastMouseDownPoint: { x: number; y: number } | null = null;

function isExtensionContextValid(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.runtime?.id);
}

function hydrateSessionGlossary(): void {
  if (
    !sessionGlossaryEnabled ||
    !isExtensionContextValid() ||
    window !== window.top ||
    !window.location.hostname
  ) {
    return;
  }
  const msg: SessionGlossaryMessage = {
    type: 'session_glossary_get',
    hostname: window.location.hostname,
  };
  void chrome.runtime
    .sendMessage(msg)
    .then((res) => {
      const response = res as SessionGlossaryResponse | undefined;
      if (response?.entries?.length) {
        applySessionGlossary(response.entries);
      }
    })
    .catch(() => {
      // 忽略扩展上下文失效
    });
}

function loadSettings(): void {
  if (!isExtensionContextValid()) {
    return;
  }
  void chrome.storage.local
    .get(CONFIG_STORAGE_KEY)
    .then((result) => {
      const saved = (result[CONFIG_STORAGE_KEY] ?? {}) as Partial<GlossaConfig>;
      if (typeof saved.altClickEnabled === 'boolean') {
        altClickEnabled = saved.altClickEnabled;
      }
      hasRefineModel = Boolean(saved.refineModel?.trim());
      if (typeof saved.sessionGlossaryEnabled === 'boolean') {
        sessionGlossaryEnabled = saved.sessionGlossaryEnabled;
        if (sessionGlossaryEnabled) {
          hydrateSessionGlossary();
        }
      }
    })
    .catch(() => {
      // 忽略扩展上下文失效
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
  if (typeof next?.refineModel === 'string') {
    hasRefineModel = Boolean(next.refineModel.trim());
  }
  if (typeof next?.sessionGlossaryEnabled === 'boolean') {
    const wasEnabled = sessionGlossaryEnabled;
    sessionGlossaryEnabled = next.sessionGlossaryEnabled;
    if (!wasEnabled && sessionGlossaryEnabled) {
      hydrateSessionGlossary();
    }
  }
});

loadSettings();

function scheduleSpaHydrate(): void {
  if (!sessionGlossaryEnabled || window !== window.top) {
    return;
  }
  if (window.location.href === lastUrl) {
    return;
  }
  lastUrl = window.location.href;
  if (spaHydrateTimer !== null) {
    window.clearTimeout(spaHydrateTimer);
  }
  spaHydrateTimer = window.setTimeout(() => {
    spaHydrateTimer = null;
    hydrateSessionGlossary();
  }, 450);
}

if (window === window.top && document.body) {
  window.addEventListener('popstate', scheduleSpaHydrate);
  const observer = new MutationObserver(() => {
    if (window.location.href !== lastUrl) {
      scheduleSpaHydrate();
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

function stopActiveTranslation(): void {
  if (activePort) {
    activePort.disconnect();
    activePort = null;
  }
}

function connectAndStream(
  request: TranslateRequest,
  onDone?: (fullTranslation: string) => void,
): void {
  stopActiveTranslation();

  if (!isExtensionContextValid()) {
    ui.setTranslationError('扩展已更新，请按 F5 刷新当前页面后重试。');
    return;
  }

  let port: chrome.runtime.Port;
  try {
    port = chrome.runtime.connect({ name: TRANSLATE_PORT_NAME });
  } catch {
    ui.setTranslationError('扩展已更新，请按 F5 刷新当前页面后重试。');
    return;
  }
  activePort = port;
  let fullTranslation = '';

  port.onMessage.addListener((msg: unknown) => {
    if (activePort !== port) {
      return;
    }
    const event = msg as TranslateStreamEvent;
    if (event.type === 'chunk') {
      fullTranslation += event.delta;
      ui.appendTranslation(event.delta);
    } else if (event.type === 'error') {
      ui.setTranslationError(event.message);
      stopActiveTranslation();
    } else if (event.type === 'done') {
      ui.finishTranslation();
      onDone?.(fullTranslation);
      stopActiveTranslation();
    }
  });

  port.onDisconnect.addListener(() => {
    if (activePort === port) {
      activePort = null;
    }
  });

  port.postMessage(request);
}

function streamToCard(
  anchor: AnchorRectSource,
  source: CardSourceContent,
  request: TranslateRequest,
  onDone?: (fullTranslation: string) => void,
): void {
  const onRefine = hasRefineModel
    ? () => {
        ui.resetForRefine();
        connectAndStream({ ...request, useRefineModel: true }, onDone);
      }
    : null;

  ui.showCard(
    anchor,
    source,
    () => {
      stopActiveTranslation();
    },
    onRefine,
  );

  connectAndStream(request, onDone);
}

function startTranslation(
  text: string,
  anchor: AnchorRectSource,
  context?: string,
  anchorNode: Node | null = null,
): void {
  streamToCard(
    anchor,
    text,
    {
      type: 'translate',
      text,
      context,
      pageTopic: extractPageTopic(),
    },
    (fullTranslation) => {
      const gloss = recordAndAnnotateGloss(text, fullTranslation, anchorNode);
      if (gloss && sessionGlossaryEnabled && isExtensionContextValid() && window.location.hostname) {
        const msg: SessionGlossaryMessage = {
          type: 'session_glossary_add',
          hostname: window.location.hostname,
          term: text.trim(),
          gloss,
        };
        void chrome.runtime.sendMessage(msg).catch(() => {});
      }
    },
  );
}

function startImageTranslation(imageDataUrl: string, rect: DOMRect): void {
  const docLeft = rect.left + window.scrollX;
  const docTop = rect.top + window.scrollY;
  const anchor: AnchorRectSource = () =>
    new DOMRect(docLeft - window.scrollX, docTop - window.scrollY, rect.width, rect.height);

  streamToCard(
    anchor,
    { type: 'image', dataUrl: imageDataUrl },
    {
      type: 'translate',
      text: '',
      pageTopic: extractPageTopic(),
      imageDataUrl,
    },
  );
}

interface ResolvedSelection {
  text: string;
  anchor: AnchorRectSource;
  context?: string;
  anchorNode: Node | null;
}

function getReadonlyTextareaSelection(
  target: EventTarget | null,
  pointer?: { x: number; y: number } | null,
): ResolvedSelection | null {
  const active = document.activeElement;
  const textarea =
    target instanceof HTMLTextAreaElement
      ? target
      : active instanceof HTMLTextAreaElement
        ? active
        : null;

  if (!textarea || (!textarea.readOnly && textarea.getAttribute('aria-readonly') !== 'true')) {
    return null;
  }

  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  if (typeof start !== 'number' || typeof end !== 'number' || end <= start) {
    return null;
  }

  const selectedText = textarea.value.slice(start, end).trim();
  if (selectedText.length < 2 || selectedText.length > MAX_TEXT_LENGTH) {
    return null;
  }

  const contextStart = Math.max(0, start - 300);
  const contextEnd = Math.min(textarea.value.length, end + 300);
  const context = textarea.value.slice(contextStart, contextEnd).trim() || undefined;
  const rect = pointer
    ? new DOMRect(pointer.x, pointer.y, 1, 1)
    : textarea.getBoundingClientRect();

  return { text: selectedText, anchor: rect, context, anchorNode: textarea };
}

function resolveCurrentSelection(
  target: EventTarget | null,
  pointer?: { x: number; y: number } | null,
): ResolvedSelection | null {
  const selection = window.getSelection();
  if (selection && selection.rangeCount > 0 && !selection.isCollapsed) {
    const selectedText = selection.toString().trim();
    if (selectedText.length >= 2 && selectedText.length <= MAX_TEXT_LENGTH) {
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (rect.width > 0 || rect.height > 0) {
        const clonedRange = range.cloneRange();
        return {
          text: selectedText,
          anchor: () => {
            const liveRect = clonedRange.getBoundingClientRect();
            return liveRect.width > 0 || liveRect.height > 0 ? liveRect : null;
          },
          context: extractSelectionContext(range),
          anchorNode: range.endContainer,
        };
      }
    }
  }

  return getReadonlyTextareaSelection(target, pointer);
}

function handleSelectionCheck(event: MouseEvent): void {
  const resolved = resolveCurrentSelection(event.target, {
    x: event.clientX,
    y: event.clientY,
  });
  if (!resolved) {
    ui.hideTriggerIcon();
    return;
  }

  const isDraggingLeft =
    lastMouseDownPoint !== null && event.clientX < lastMouseDownPoint.x - 4;
  const triggerAnchor = new DOMRect(event.clientX, event.clientY, 1, 1);
  ui.showTriggerIcon(
    triggerAnchor,
    () => {
      startTranslation(resolved.text, resolved.anchor, resolved.context, resolved.anchorNode);
    },
    isDraggingLeft ? 'bottom-left' : 'bottom-right',
  );
}

chrome.runtime.onMessage.addListener((msg: unknown) => {
  const command = msg as Partial<TranslateSelectionCommand | StartRegionCaptureCommand> | null;
  if (command?.type === 'translate_selection') {
    const resolved = resolveCurrentSelection(document.activeElement, lastMouseUpPoint);
    if (!resolved) {
      return;
    }
    startTranslation(resolved.text, resolved.anchor, resolved.context, resolved.anchorNode);
    return;
  }

  if (command?.type === 'start_region_capture' && window === window.top) {
    ui.hideTriggerIcon();
    ui.hideCard();
    stopActiveTranslation();
    startRegionCapture({
      onCaptured: ({ imageDataUrl, rect }) => {
        startImageTranslation(imageDataUrl, rect);
      },
      onError: (message, rect) => {
        ui.showCard(rect, '局部框选', () => {
          stopActiveTranslation();
        });
        ui.setTranslationError(message);
      },
    });
  }
});

window.addEventListener(
  'mouseup',
  (event) => {
    if (ui.isEventInside(event) || event.altKey) {
      return;
    }
    lastMouseUpPoint = { x: event.clientX, y: event.clientY };
    if (selectionTimer !== null) {
      window.clearTimeout(selectionTimer);
    }
    selectionTimer = window.setTimeout(() => {
      selectionTimer = null;
      handleSelectionCheck(event);
    }, 20);
  },
  true,
);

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
    startTranslation(
      text,
      () => (block.isConnected ? block.getBoundingClientRect() : null),
      context,
      block,
    );
  },
  true,
);

document.addEventListener('mousedown', (event) => {
  if (ui.isEventInside(event)) {
    return;
  }
  lastMouseDownPoint = { x: event.clientX, y: event.clientY };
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
