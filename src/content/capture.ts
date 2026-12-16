import type { CaptureVisibleTabRequest, CaptureVisibleTabResponse } from '../shared/types';

const CAPTURE_STYLES = `
:host {
  all: initial;
}

.glossa-capture-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  background: rgba(15, 23, 42, 0.28);
  cursor: crosshair;
  user-select: none;
}

.glossa-capture-hint {
  position: fixed;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.85);
  color: #f8fafc;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  font-size: 12px;
  pointer-events: none;
}

.glossa-capture-box {
  position: fixed;
  border: 2px dashed #3b82f6;
  background: rgba(59, 130, 246, 0.12);
  pointer-events: none;
  box-sizing: border-box;
}

[hidden] {
  display: none !important;
}
`;

const MIN_SELECTION_PX = 20;

export interface CapturedRegion {
  imageDataUrl: string;
  rect: DOMRect;
}

function waitNextPaint(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => {
      window.setTimeout(resolve, 35);
    });
  });
}

function cropImageDataUrl(fullDataUrl: string, rect: DOMRect): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const dpr = window.devicePixelRatio || 1;
      const sx = Math.max(0, Math.round(rect.left * dpr));
      const sy = Math.max(0, Math.round(rect.top * dpr));
      const sw = Math.min(img.naturalWidth - sx, Math.round(rect.width * dpr));
      const sh = Math.min(img.naturalHeight - sy, Math.round(rect.height * dpr));

      if (sw <= 0 || sh <= 0) {
        reject(new Error('框选区域超出可见画面范围'));
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('无法创建画布上下文'));
        return;
      }

      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('无法解码页面截图'));
    img.src = fullDataUrl;
  });
}

let activeCancel: (() => void) | null = null;

export function startRegionCapture(callbacks: {
  onCaptured: (result: CapturedRegion) => void;
  onError: (message: string, rect: DOMRect) => void;
}): void {
  activeCancel?.();

  const host = document.createElement('div');
  host.id = 'glossa-capture-host';
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = CAPTURE_STYLES;

  const backdrop = document.createElement('div');
  backdrop.className = 'glossa-capture-backdrop';

  const hint = document.createElement('div');
  hint.className = 'glossa-capture-hint';
  hint.textContent = '拖拽框选要识图翻译的区域 · Esc 或右键取消';

  const box = document.createElement('div');
  box.className = 'glossa-capture-box';
  box.hidden = true;

  backdrop.append(hint, box);
  shadow.append(style, backdrop);
  document.documentElement.appendChild(host);

  let dragging = false;
  let startX = 0;
  let startY = 0;
  let currentRect = new DOMRect(0, 0, 0, 0);

  const cleanup = (): void => {
    window.removeEventListener('keydown', onKeyDown, true);
    host.remove();
    if (activeCancel === cleanup) {
      activeCancel = null;
    }
  };
  activeCancel = cleanup;

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cleanup();
    }
  };

  window.addEventListener('keydown', onKeyDown, true);

  backdrop.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    cleanup();
  });

  backdrop.addEventListener('mousedown', (event) => {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    dragging = true;
    startX = event.clientX;
    startY = event.clientY;
    currentRect = new DOMRect(startX, startY, 0, 0);
    box.style.left = `${startX}px`;
    box.style.top = `${startY}px`;
    box.style.width = '0px';
    box.style.height = '0px';
    box.hidden = false;
  });

  backdrop.addEventListener('mousemove', (event) => {
    if (!dragging) {
      return;
    }
    const left = Math.min(startX, event.clientX);
    const top = Math.min(startY, event.clientY);
    const width = Math.abs(event.clientX - startX);
    const height = Math.abs(event.clientY - startY);
    currentRect = new DOMRect(left, top, width, height);

    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
    box.style.width = `${width}px`;
    box.style.height = `${height}px`;
  });

  backdrop.addEventListener('mouseup', async (event) => {
    if (!dragging || event.button !== 0) {
      return;
    }
    dragging = false;
    const finalRect = currentRect;
    cleanup();

    if (finalRect.width < MIN_SELECTION_PX || finalRect.height < MIN_SELECTION_PX) {
      return;
    }

    await waitNextPaint();

    try {
      const request: CaptureVisibleTabRequest = { type: 'capture_visible_tab' };
      const response = (await chrome.runtime.sendMessage(request)) as CaptureVisibleTabResponse;
      if (!response?.ok) {
        callbacks.onError(response?.message ?? '截取页面失败', finalRect);
        return;
      }
      const imageDataUrl = await cropImageDataUrl(response.dataUrl, finalRect);
      callbacks.onCaptured({ imageDataUrl, rect: finalRect });
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      callbacks.onError(`截图处理失败：${detail}`, finalRect);
    }
  });
}
