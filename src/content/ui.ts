const STYLES = `
:host {
  all: initial;
}

.glossa-layer {
  position: absolute;
  top: 0;
  left: 0;
  width: 0;
  height: 0;
  pointer-events: none;
  z-index: 2147483647;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  line-height: 1.55;
  color: #0f172a;
}

.glossa-trigger {
  position: absolute;
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #2563eb;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(15, 23, 42, 0.14);
  transition: transform 0.12s ease, background-color 0.12s ease;
  user-select: none;
}

.glossa-trigger:hover {
  transform: translateY(-1px);
  background: #eff6ff;
}

.glossa-card {
  position: absolute;
  pointer-events: auto;
  width: 380px;
  max-width: calc(100vw - 24px);
  background: #ffffff;
  color: #0f172a;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.18);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.glossa-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid #e2e8f0;
  background: #f8fafc;
}

.glossa-brand {
  font-size: 12px;
  font-weight: 700;
  color: #2563eb;
  letter-spacing: 0.02em;
}

.glossa-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.glossa-btn {
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 12px;
  cursor: pointer;
}

.glossa-btn:hover {
  background: #f1f5f9;
}

.glossa-source {
  padding: 10px 12px;
  font-size: 12px;
  color: #64748b;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  max-height: 160px;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-word;
}

.glossa-source-img {
  display: block;
  max-width: 100%;
  max-height: 140px;
  margin: 0 auto;
  border-radius: 6px;
  object-fit: contain;
}

.glossa-body {
  padding: 12px;
  font-size: 14px;
  color: #0f172a;
  max-height: 240px;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-word;
}

.glossa-body.is-loading {
  color: #64748b;
}

.glossa-body.is-error {
  color: #dc2626;
}

@media (prefers-color-scheme: dark) {
  .glossa-trigger {
    background: #1e293b;
    border-color: #475569;
    color: #60a5fa;
  }
  .glossa-trigger:hover {
    background: #334155;
  }
  .glossa-card {
    background: #1e293b;
    color: #f1f5f9;
    border-color: #334155;
  }
  .glossa-header {
    background: #0f172a;
    border-bottom-color: #334155;
  }
  .glossa-brand {
    color: #60a5fa;
  }
  .glossa-btn {
    background: #1e293b;
    color: #e2e8f0;
    border-color: #475569;
  }
  .glossa-btn:hover {
    background: #334155;
  }
  .glossa-source {
    background: #0f172a;
    color: #94a3b8;
    border-bottom-color: #334155;
  }
  .glossa-body {
    color: #f1f5f9;
  }
  .glossa-body.is-loading {
    color: #94a3b8;
  }
  .glossa-body.is-error {
    color: #f87171;
  }
}

[hidden] {
  display: none !important;
}
`;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export type AnchorRectSource = DOMRect | (() => DOMRect | null);

export type CardSourceContent = string | { type: 'image'; dataUrl: string };

function toRectGetter(source: AnchorRectSource): () => DOMRect | null {
  return typeof source === 'function' ? source : () => source;
}

export class GlossaUI {
  private host: HTMLDivElement;
  private triggerBtn: HTMLButtonElement;
  private cardEl: HTMLDivElement;
  private sourceEl: HTMLDivElement;
  private bodyEl: HTMLDivElement;
  private copyBtn: HTMLButtonElement;
  private closeBtn: HTMLButtonElement;

  private onTriggerClick: (() => void) | null = null;
  private onCardClose: (() => void) | null = null;
  private getTriggerRect: (() => DOMRect | null) | null = null;
  private getCardRect: (() => DOMRect | null) | null = null;
  private translationText = '';
  private copyResetTimer: number | null = null;

  constructor() {
    this.host = document.createElement('div');
    this.host.id = 'glossa-shadow-host';
    const shadow = this.host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = STYLES;

    const layer = document.createElement('div');
    layer.className = 'glossa-layer';

    this.triggerBtn = document.createElement('button');
    this.triggerBtn.type = 'button';
    this.triggerBtn.className = 'glossa-trigger';
    this.triggerBtn.textContent = '译';
    this.triggerBtn.title = 'Glossa 局部语境翻译';
    this.triggerBtn.hidden = true;

    this.cardEl = document.createElement('div');
    this.cardEl.className = 'glossa-card';
    this.cardEl.hidden = true;

    const header = document.createElement('div');
    header.className = 'glossa-header';

    const brand = document.createElement('span');
    brand.className = 'glossa-brand';
    brand.textContent = 'Glossa';

    const actions = document.createElement('div');
    actions.className = 'glossa-actions';

    this.copyBtn = document.createElement('button');
    this.copyBtn.type = 'button';
    this.copyBtn.className = 'glossa-btn';
    this.copyBtn.textContent = '复制';

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'glossa-btn';
    this.closeBtn.textContent = '✕';
    this.closeBtn.title = '关闭 (Esc)';

    actions.append(this.copyBtn, this.closeBtn);
    header.append(brand, actions);

    this.sourceEl = document.createElement('div');
    this.sourceEl.className = 'glossa-source';

    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'glossa-body';

    this.cardEl.append(header, this.sourceEl, this.bodyEl);
    layer.append(this.triggerBtn, this.cardEl);
    shadow.append(style, layer);

    document.documentElement.appendChild(this.host);

    this.triggerBtn.addEventListener('mousedown', (event) => {
      event.preventDefault();
      event.stopPropagation();
    });

    this.triggerBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      this.onTriggerClick?.();
    });

    this.copyBtn.addEventListener('click', () => {
      if (!this.translationText) {
        return;
      }
      void navigator.clipboard.writeText(this.translationText).then(() => {
        this.copyBtn.textContent = '已复制';
        if (this.copyResetTimer !== null) {
          window.clearTimeout(this.copyResetTimer);
        }
        this.copyResetTimer = window.setTimeout(() => {
          this.copyBtn.textContent = '复制';
          this.copyResetTimer = null;
        }, 1500);
      });
    });

    this.closeBtn.addEventListener('click', () => {
      this.hideCard();
      this.onCardClose?.();
    });

    const handleViewportChange = (): void => {
      this.repositionActiveElements();
    };
    window.addEventListener('resize', handleViewportChange);
    window.visualViewport?.addEventListener('resize', handleViewportChange);
    window.visualViewport?.addEventListener('scroll', handleViewportChange);
  }

  private positionTriggerIcon(rect: DOMRect): void {
    const margin = 8;
    const iconSize = 28;
    const viewportLeft = clamp(rect.right + 6, margin, window.innerWidth - iconSize - margin);
    const viewportTop = clamp(rect.bottom + 6, margin, window.innerHeight - iconSize - margin);

    this.triggerBtn.style.left = `${viewportLeft + window.scrollX}px`;
    this.triggerBtn.style.top = `${viewportTop + window.scrollY}px`;
  }

  private positionCard(rect: DOMRect): void {
    const margin = 12;
    const cardWidth = Math.min(380, window.innerWidth - margin * 2);
    const cardHeight = this.cardEl.offsetHeight || 180;

    const viewportLeft = clamp(rect.left, margin, window.innerWidth - cardWidth - margin);
    const fitsBelow = rect.bottom + 8 + cardHeight <= window.innerHeight - margin;
    const viewportTop = fitsBelow
      ? rect.bottom + 8
      : clamp(rect.top - cardHeight - 8, margin, window.innerHeight - cardHeight - margin);

    this.cardEl.style.left = `${viewportLeft + window.scrollX}px`;
    this.cardEl.style.top = `${viewportTop + window.scrollY}px`;
  }

  private repositionActiveElements(): void {
    if (!this.triggerBtn.hidden && this.getTriggerRect) {
      const rect = this.getTriggerRect();
      if (rect) {
        this.positionTriggerIcon(rect);
      }
    }
    if (!this.cardEl.hidden && this.getCardRect) {
      const rect = this.getCardRect();
      if (rect) {
        this.positionCard(rect);
      }
    }
  }

  private ensureMounted(): void {
    if (!this.host.isConnected) {
      document.documentElement.appendChild(this.host);
    }
  }

  isEventInside(event: Event): boolean {
    return event.composedPath().includes(this.host);
  }

  isCardVisible(): boolean {
    return !this.cardEl.hidden;
  }

  showTriggerIcon(anchor: AnchorRectSource, onClick: () => void): void {
    this.ensureMounted();
    this.onTriggerClick = onClick;
    this.getTriggerRect = toRectGetter(anchor);
    const rect = this.getTriggerRect();
    if (!rect) {
      return;
    }
    this.positionTriggerIcon(rect);
    this.triggerBtn.hidden = false;
  }

  hideTriggerIcon(): void {
    this.triggerBtn.hidden = true;
    this.onTriggerClick = null;
    this.getTriggerRect = null;
  }

  showCard(anchor: AnchorRectSource, source: CardSourceContent, onClose: () => void): void {
    this.ensureMounted();
    this.hideTriggerIcon();
    this.onCardClose = onClose;
    this.getCardRect = toRectGetter(anchor);
    this.translationText = '';
    this.copyBtn.textContent = '复制';
    this.sourceEl.replaceChildren();
    if (typeof source === 'string') {
      this.sourceEl.textContent = source;
    } else {
      const img = document.createElement('img');
      img.className = 'glossa-source-img';
      img.src = source.dataUrl;
      img.alt = '框选区域截图';
      this.sourceEl.appendChild(img);
    }
    this.bodyEl.textContent = '翻译中...';
    this.bodyEl.className = 'glossa-body is-loading';
    this.cardEl.hidden = false;

    const rect = this.getCardRect();
    if (rect) {
      this.positionCard(rect);
    }
  }

  appendTranslation(delta: string): void {
    if (!this.translationText) {
      this.bodyEl.textContent = '';
      this.bodyEl.className = 'glossa-body';
    }
    this.translationText += delta;
    this.bodyEl.textContent = this.translationText;
  }

  setTranslationError(message: string): void {
    this.bodyEl.textContent = message;
    this.bodyEl.className = 'glossa-body is-error';
  }

  hideCard(): void {
    this.cardEl.hidden = true;
    this.getCardRect = null;
  }
}
