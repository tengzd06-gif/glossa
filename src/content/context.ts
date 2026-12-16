const BLOCK_SELECTOR = 'p, li, blockquote, dd, dt, td, th, h1, h2, h3, h4, h5, h6';
const EXCLUDED_CONTAINER_SELECTOR =
  'pre, nav, footer, [role="banner"], [role="navigation"], [role="menubar"], [role="menu"], [role="tablist"]';
const MAX_CONTEXT_LENGTH = 1200;
const MAX_TOPIC_LENGTH = 240;

export function extractPageTopic(): string | undefined {
  const title = normalizeText(document.title);
  const heading = normalizeText(
    document.querySelector('main h1, article h1, h1')?.textContent,
  );
  const description = normalizeText(
    document.querySelector('meta[name="description"]')?.getAttribute('content'),
  );

  const parts: string[] = [];
  if (title) {
    parts.push(title);
  }
  if (heading && !title.toLowerCase().includes(heading.toLowerCase())) {
    parts.push(heading);
  }
  if (description && !parts.some((p) => p.toLowerCase().includes(description.toLowerCase()))) {
    parts.push(description);
  }

  const combined = parts.join(' | ');
  if (!combined) {
    return undefined;
  }
  return combined.length <= MAX_TOPIC_LENGTH
    ? combined
    : `${combined.slice(0, MAX_TOPIC_LENGTH)}...`;
}

function normalizeText(raw: string | null | undefined): string {
  return (raw ?? '').replace(/\s+/g, ' ').trim();
}

function truncateContext(text: string): string {
  if (text.length <= MAX_CONTEXT_LENGTH) {
    return text;
  }
  return `${text.slice(0, MAX_CONTEXT_LENGTH)}...`;
}

function isInExcludedContainer(element: Element): boolean {
  if (element.closest(EXCLUDED_CONTAINER_SELECTOR)) {
    return true;
  }
  const header = element.closest('header');
  return Boolean(header && !header.closest('main, article'));
}

function findLeafProseBlock(element: Element): HTMLElement | null {
  let current: Element | null = element;
  while (current && current !== document.body) {
    if (current instanceof HTMLElement) {
      if (isInExcludedContainer(current)) {
        return null;
      }
      const isDivOrBlockSpan =
        current instanceof HTMLDivElement ||
        (current.tagName === 'SPAN' && window.getComputedStyle(current).display === 'block');

      if (isDivOrBlockSpan) {
        const hasNestedBlocks = Boolean(
          current.querySelector('p, div, ul, ol, table, pre, section, article, blockquote'),
        );
        if (!hasNestedBlocks) {
          const text = normalizeText(current.innerText);
          if (text.length >= 20 && text.length <= 2000) {
            return current;
          }
        }
      }
    }
    current = current.parentElement;
  }
  return null;
}

export function findEnclosingBlock(node: Node | null): HTMLElement | null {
  if (!node) {
    return null;
  }
  const element = node instanceof Element ? node : node.parentElement;
  if (!element || isInExcludedContainer(element)) {
    return null;
  }

  const block = element.closest<HTMLElement>(BLOCK_SELECTOR);
  if (block) {
    return isInExcludedContainer(block) ? null : block;
  }

  return findLeafProseBlock(element);
}

export function extractSelectionContext(range: Range): string | undefined {
  const block = findEnclosingBlock(range.commonAncestorContainer);
  if (!block) {
    return undefined;
  }
  const blockText = normalizeText(block.innerText);
  if (!blockText) {
    return undefined;
  }
  return truncateContext(blockText);
}

export function extractParagraphWithContext(block: HTMLElement): {
  text: string;
  context?: string;
} {
  const text = normalizeText(block.innerText);
  const parts: string[] = [];

  const prev = block.previousElementSibling;
  if (prev instanceof HTMLElement) {
    const prevText = normalizeText(prev.innerText);
    if (prevText) {
      parts.push(prevText);
    }
  }

  if (text) {
    parts.push(text);
  }

  const next = block.nextElementSibling;
  if (next instanceof HTMLElement) {
    const nextText = normalizeText(next.innerText);
    if (nextText) {
      parts.push(nextText);
    }
  }

  const combined = parts.join('\n');
  return {
    text,
    context: combined && combined !== text ? truncateContext(combined) : undefined,
  };
}
