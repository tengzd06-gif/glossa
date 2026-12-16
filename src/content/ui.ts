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
  width: 26px;
  height: 26px;
  padding: 0;
  border-radius: 8px;
  border: 1px solid rgba(15, 23, 42, 0.09);
  background: rgba(255, 255, 255, 0.76);
  backdrop-filter: blur(10px) saturate(160%);
  -webkit-backdrop-filter: blur(10px) saturate(160%);
  color: #1d4ed8;
  cursor: pointer;
  box-shadow: 0 8px 22px rgba(15, 23, 42, 0.14), 0 2px 6px rgba(15, 23, 42, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.72);
  transition: transform 0.14s ease, background-color 0.14s ease, box-shadow 0.14s ease;
  user-select: none;
}

.glossa-trigger.is-entering {
  animation: glossa-trigger-in 100ms ease-out forwards;
}

.glossa-trigger:hover {
  transform: translateY(-1px);
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 12px 26px rgba(15, 23, 42, 0.18), 0 3px 8px rgba(15, 23, 42, 0.08);
}

.glossa-trigger-svg {
  width: 15px;
  height: 15px;
  display: block;
}

.glossa-card {
  position: absolute;
  pointer-events: auto;
  width: 400px;
  max-width: calc(100vw - 24px);
  padding: 16px 20px;
  background: rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(7px) saturate(160%);
  -webkit-backdrop-filter: blur(7px) saturate(160%);
  color: #0f172a;
  border: 1px solid rgba(255, 255, 255, 0.55);
  border-radius: 12px;
  box-shadow: 0 18px 48px rgba(15, 23, 42, 0.14), 0 4px 12px rgba(15, 23, 42, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.7);
  display: flex;
  flex-direction: column;
  gap: 10px;
  box-sizing: border-box;
}

.glossa-actions {
  position: absolute;
  top: 12px;
  right: 14px;
  display: flex;
  align-items: center;
  gap: 4px;
  opacity: 0.42;
  transition: opacity 0.16s ease;
}

.glossa-card:hover .glossa-actions,
.glossa-actions:focus-within {
  opacity: 0.96;
}

.glossa-btn {
  border: none;
  background: transparent;
  color: #475569;
  border-radius: 6px;
  padding: 3px 7px;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.2;
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.glossa-btn:hover:not(:disabled) {
  background: rgba(15, 23, 42, 0.07);
  color: #0f172a;
}

.glossa-btn:disabled {
  opacity: 0.5;
  cursor: default;
}

.glossa-source {
  padding-right: 76px;
  font-size: 12.5px;
  line-height: 1.5;
  color: rgba(51, 65, 85, 0.9);
  text-shadow: 0 0 6px rgba(255, 255, 255, 0.92);
  max-height: 150px;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-word;
}

.glossa-source.has-refine {
  padding-right: 118px;
}

.glossa-source-img {
  display: block;
  max-width: 100%;
  max-height: 140px;
  border-radius: 8px;
  object-fit: contain;
}

.glossa-body {
  font-size: 15px;
  font-weight: 500;
  line-height: 1.7;
  color: #09090b;
  text-shadow: 0 0 8px rgba(255, 255, 255, 0.96), 0 0 3px rgba(255, 255, 255, 0.96);
  max-height: 280px;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-word;
}

.glossa-body.is-loading {
  color: rgba(100, 116, 139, 0.85);
}

.glossa-body.is-error {
  color: #dc2626;
}

.glossa-dots {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 24px;
}

.glossa-dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: rgba(71, 85, 105, 0.72);
  animation: glossa-breathe 1.2s ease-in-out infinite;
}

.glossa-dot:nth-child(2) {
  animation-delay: 0.2s;
}

.glossa-dot:nth-child(3) {
  animation-delay: 0.4s;
}

.glossa-chunk {
  animation: glossa-fade-in 80ms ease-out forwards;
}

.glossa-cursor {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  margin-left: 4px;
  vertical-align: middle;
  background: rgba(59, 130, 246, 0.78);
  animation: glossa-breathe 1s ease-in-out infinite;
  transition: opacity 180ms ease-out;
}

.glossa-cursor.is-fading {
  opacity: 0;
  animation: none;
}

@keyframes glossa-breathe {
  0%, 100% {
    opacity: 0.25;
  }
  50% {
    opacity: 0.75;
  }
}

@keyframes glossa-fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes glossa-trigger-in {
  from {
    opacity: 0;
    transform: scale(0.88);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .glossa-dot,
  .glossa-chunk,
  .glossa-cursor,
  .glossa-trigger.is-entering {
    animation: none;
    transition: none;
  }
  .glossa-dot {
    opacity: 0.55;
  }
  .glossa-cursor {
    opacity: 0.75;
  }
}

@media (prefers-color-scheme: dark) {
  .glossa-trigger {
    background: rgba(24, 24, 27, 0.76);
    border-color: rgba(255, 255, 255, 0.14);
    color: #93c5fd;
    box-shadow: 0 10px 26px rgba(0, 0, 0, 0.42), 0 2px 6px rgba(0, 0, 0, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.1);
  }
  .glossa-trigger:hover {
    background: rgba(39, 39, 42, 0.9);
  }
  .glossa-card {
    background: rgba(24, 24, 27, 0.24);
    color: #f4f4f5;
    border-color: rgba(255, 255, 255, 0.16);
    box-shadow: 0 20px 54px rgba(0, 0, 0, 0.48), 0 4px 14px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.1);
  }
  .glossa-btn {
    color: #a1a1aa;
  }
  .glossa-btn:hover {
    background: rgba(255, 255, 255, 0.1);
    color: #f4f4f5;
  }
  .glossa-source {
    color: rgba(212, 212, 216, 0.88);
    text-shadow: 0 0 6px rgba(9, 9, 11, 0.9);
  }
  .glossa-body {
    color: #fafafa;
    text-shadow: 0 0 8px rgba(9, 9, 11, 0.95), 0 0 3px rgba(9, 9, 11, 0.92);
  }
  .glossa-body.is-loading {
    color: rgba(161, 161, 170, 0.85);
  }
  .glossa-body.is-error {
    color: #f87171;
  }
  .glossa-dot {
    background: rgba(161, 161, 170, 0.78);
  }
  .glossa-cursor {
    background: rgba(147, 197, 253, 0.82);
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

function createTranslateVectorIcon(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'glossa-trigger-svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.5');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');

  const paths = [
    'M5 8l6 6',
    'M4 14l6-6 2-3',
    'M2 5h12',
    'M7 2h1',
    'M22 22l-5-10-5 10',
    'M14 18h6',
  ];
  for (const d of paths) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
  }
  return svg;
}

export class GlossaUI {
  private host: HTMLDivElement;
  private triggerBtn: HTMLButtonElement;
  private cardEl: HTMLDivElement;
  private sourceEl: HTMLDivElement;
  private bodyEl: HTMLDivElement;
  private copyBtn: HTMLButtonElement;
  private refineBtn: HTMLButtonElement;
  private closeBtn: HTMLButtonElement;

  private onTriggerClick: (() => void) | null = null;
  private onCardClose: (() => void) | null = null;
  private onCardRefine: (() => void) | null = null;
  private getTriggerRect: (() => DOMRect | null) | null = null;
  private triggerPlacement: 'bottom-right' | 'bottom-left' = 'bottom-right';
  private getCardRect: (() => DOMRect | null) | null = null;
  private translationText = '';
  private copyResetTimer: number | null = null;
  private cursorEl: HTMLSpanElement | null = null;
  private cursorFadeTimer: number | null = null;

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
    this.triggerBtn.appendChild(createTranslateVectorIcon());
    this.triggerBtn.title = 'Glossa 局部语境翻译';
    this.triggerBtn.setAttribute('aria-label', 'Glossa 局部语境翻译');
    this.triggerBtn.hidden = true;

    this.cardEl = document.createElement('div');
    this.cardEl.className = 'glossa-card';
    this.cardEl.hidden = true;

    const actions = document.createElement('div');
    actions.className = 'glossa-actions';

    this.refineBtn = document.createElement('button');
    this.refineBtn.type = 'button';
    this.refineBtn.className = 'glossa-btn';
    this.refineBtn.textContent = '精翻';
    this.refineBtn.title = '使用精翻模型重新翻译';
    this.refineBtn.hidden = true;

    this.copyBtn = document.createElement('button');
    this.copyBtn.type = 'button';
    this.copyBtn.className = 'glossa-btn';
    this.copyBtn.textContent = '复制';

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'glossa-btn';
    this.closeBtn.textContent = '✕';
    this.closeBtn.title = '关闭 (Esc)';

    actions.append(this.refineBtn, this.copyBtn, this.closeBtn);

    this.sourceEl = document.createElement('div');
    this.sourceEl.className = 'glossa-source';

    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'glossa-body';

    this.cardEl.append(actions, this.sourceEl, this.bodyEl);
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

    this.refineBtn.addEventListener('click', () => {
      this.onCardRefine?.();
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
    const iconSize = 26;
    const rawLeft =
      this.triggerPlacement === 'bottom-left'
        ? rect.left - iconSize - 8
        : rect.right + 6;
    const viewportLeft = clamp(rawLeft, margin, window.innerWidth - iconSize - margin);
    const viewportTop = clamp(rect.bottom + 8, margin, window.innerHeight - iconSize - margin);

    this.triggerBtn.style.left = `${viewportLeft + window.scrollX}px`;
    this.triggerBtn.style.top = `${viewportTop + window.scrollY}px`;
  }

  private positionCard(rect: DOMRect): void {
    const margin = 12;
    const cardWidth = Math.min(400, window.innerWidth - margin * 2);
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

  showTriggerIcon(
    anchor: AnchorRectSource,
    onClick: () => void,
    placement: 'bottom-right' | 'bottom-left' = 'bottom-right',
  ): void {
    this.ensureMounted();
    this.onTriggerClick = onClick;
    this.triggerPlacement = placement;
    this.getTriggerRect = toRectGetter(anchor);
    const rect = this.getTriggerRect();
    if (!rect) {
      return;
    }
    const wasHidden = this.triggerBtn.hidden;
    this.positionTriggerIcon(rect);
    if (wasHidden) {
      this.triggerBtn.classList.remove('is-entering');
      void this.triggerBtn.offsetWidth;
      this.triggerBtn.classList.add('is-entering');
    }
    this.triggerBtn.hidden = false;
  }

  hideTriggerIcon(): void {
    this.triggerBtn.hidden = true;
    this.onTriggerClick = null;
    this.getTriggerRect = null;
  }

  private clearCursor(): void {
    if (this.cursorFadeTimer !== null) {
      window.clearTimeout(this.cursorFadeTimer);
      this.cursorFadeTimer = null;
    }
    this.cursorEl?.remove();
    this.cursorEl = null;
  }

  private createDotsLoader(): HTMLSpanElement {
    const wrapper = document.createElement('span');
    wrapper.className = 'glossa-dots';
    wrapper.setAttribute('aria-label', '正在翻译');
    for (let i = 0; i < 3; i += 1) {
      const dot = document.createElement('span');
      dot.className = 'glossa-dot';
      wrapper.appendChild(dot);
    }
    return wrapper;
  }

  showCard(
    anchor: AnchorRectSource,
    source: CardSourceContent,
    onClose: () => void,
    onRefine?: (() => void) | null,
  ): void {
    this.ensureMounted();
    this.hideTriggerIcon();
    this.clearCursor();
    this.onCardClose = onClose;
    this.onCardRefine = onRefine ?? null;
    this.getCardRect = toRectGetter(anchor);
    this.translationText = '';
    this.copyBtn.textContent = '复制';
    this.refineBtn.hidden = !this.onCardRefine;
    this.refineBtn.disabled = false;
    this.refineBtn.textContent = '精翻';
    this.sourceEl.className = this.onCardRefine ? 'glossa-source has-refine' : 'glossa-source';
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
    this.bodyEl.replaceChildren(this.createDotsLoader());
    this.bodyEl.className = 'glossa-body is-loading';
    this.cardEl.hidden = false;

    const rect = this.getCardRect();
    if (rect) {
      this.positionCard(rect);
    }
  }

  appendTranslation(delta: string): void {
    if (!this.translationText) {
      this.bodyEl.replaceChildren();
      this.bodyEl.className = 'glossa-body';
      const cursor = document.createElement('span');
      cursor.className = 'glossa-cursor';
      this.cursorEl = cursor;
      this.bodyEl.appendChild(cursor);
    }

    this.translationText += delta;
    const chunk = document.createElement('span');
    chunk.className = 'glossa-chunk';
    chunk.textContent = delta;

    if (this.cursorEl && this.cursorEl.parentNode === this.bodyEl) {
      this.bodyEl.insertBefore(chunk, this.cursorEl);
    } else {
      this.bodyEl.appendChild(chunk);
    }
  }

  resetForRefine(): void {
    this.clearCursor();
    this.translationText = '';
    this.copyBtn.textContent = '复制';
    this.refineBtn.disabled = true;
    this.refineBtn.textContent = '精翻中';
    this.bodyEl.replaceChildren(this.createDotsLoader());
    this.bodyEl.className = 'glossa-body is-loading';
  }

  finishTranslation(): void {
    if (!this.refineBtn.hidden) {
      this.refineBtn.disabled = false;
      this.refineBtn.textContent = '精翻';
    }
    if (!this.cursorEl || !this.cursorEl.isConnected) {
      return;
    }
    const cursor = this.cursorEl;
    cursor.classList.add('is-fading');
    this.cursorFadeTimer = window.setTimeout(() => {
      cursor.remove();
      if (this.cursorEl === cursor) {
        this.cursorEl = null;
      }
      this.cursorFadeTimer = null;
    }, 180);
  }

  setTranslationError(message: string): void {
    this.clearCursor();
    if (!this.refineBtn.hidden) {
      this.refineBtn.disabled = false;
      this.refineBtn.textContent = '精翻';
    }
    this.bodyEl.replaceChildren();
    this.bodyEl.textContent = message;
    this.bodyEl.className = 'glossa-body is-error';
  }

  hideCard(): void {
    this.clearCursor();
    this.onCardRefine = null;
    this.cardEl.hidden = true;
    this.getCardRect = null;
  }
}
