import type { SessionGlossaryEntry } from '../shared/types';
import { findEnclosingBlock } from './context';

const GLOSS_STYLE_ID = 'glossa-inline-gloss-style';
const GLOSS_CLASS = 'glossa-inline-gloss';
const MAX_TERM_LENGTH = 30;
const MAX_WORD_COUNT = 3;

const sessionGlossary = new Map<string, string>();
const annotatedTermsByBlock = new WeakMap<HTMLElement, Set<string>>();

function ensureGlossStyle(): void {
  if (document.getElementById(GLOSS_STYLE_ID)) {
    return;
  }
  const style = document.createElement('style');
  style.id = GLOSS_STYLE_ID;
  style.textContent = `
.${GLOSS_CLASS} {
  font-size: 0.82em;
  color: rgba(100, 116, 139, 0.78);
  margin-left: 2px;
  font-weight: 400;
  user-select: none;
  cursor: pointer;
}
.${GLOSS_CLASS}:hover {
  color: rgba(37, 99, 235, 0.9);
}
@media (prefers-color-scheme: dark) {
  .${GLOSS_CLASS} {
    color: rgba(148, 163, 184, 0.72);
  }
  .${GLOSS_CLASS}:hover {
    color: rgba(96, 165, 250, 0.92);
  }
}
`;
  (document.head ?? document.documentElement).appendChild(style);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isGlossCandidate(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed.length < 2 || trimmed.length > MAX_TERM_LENGTH) {
    return false;
  }
  if (!/[a-zA-Z]/.test(trimmed) || /[\/\\{}()[\];=<>]/.test(trimmed)) {
    return false;
  }
  const words = trimmed.split(/\s+/);
  return words.length >= 1 && words.length <= MAX_WORD_COUNT;
}

export function normalizeGlossText(term: string, translation: string): string | null {
  const cleaned = translation
    .trim()
    .replace(/^[。，、；：！？"'`()（）\s]+|[。，、；：！？"'`()（）\s]+$/g, '');

  if (!cleaned || cleaned.toLowerCase() === term.trim().toLowerCase()) {
    return null;
  }

  const firstClause = cleaned.split(/[，,；;。\n/]/)[0]?.trim() ?? '';
  if (!firstClause) {
    return null;
  }

  return firstClause.length <= 8 ? firstClause : firstClause.slice(0, 8);
}

function isSkippableTextNode(node: Text): boolean {
  const parent = node.parentElement;
  if (!parent) {
    return true;
  }
  if (
    parent.closest(
      `#glossa-shadow-host, .${GLOSS_CLASS}, script, style, noscript, textarea, input, select, code, pre, a, button`,
    )
  ) {
    return true;
  }
  return false;
}

function annotateTermInDocument(
  normalizedTerm: string,
  gloss: string,
  anchorNode: Node | null,
): void {
  if (!document.body) {
    return;
  }

  const termKey = normalizedTerm.toLowerCase();
  sessionGlossary.set(termKey, gloss);
  ensureGlossStyle();

  const pattern = new RegExp(
    `(?<![A-Za-z0-9_])${escapeRegExp(normalizedTerm)}(?![A-Za-z0-9_])`,
    'i',
  );

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const candidates: Array<{ node: Text; block: HTMLElement; matchIndex: number; matchLength: number }> = [];

  let current = walker.nextNode();
  while (current) {
    if (current instanceof Text) {
      const isAfterAnchor =
        !anchorNode ||
        !anchorNode.isConnected ||
        Boolean(anchorNode.compareDocumentPosition(current) & Node.DOCUMENT_POSITION_FOLLOWING);

      if (isAfterAnchor && !isSkippableTextNode(current)) {
        const block = findEnclosingBlock(current);
        if (block) {
          let seenTerms = annotatedTermsByBlock.get(block);
          if (!seenTerms?.has(termKey)) {
            const match = pattern.exec(current.data);
            if (match) {
              if (!seenTerms) {
                seenTerms = new Set<string>();
                annotatedTermsByBlock.set(block, seenTerms);
              }
              seenTerms.add(termKey);
              candidates.push({
                node: current,
                block,
                matchIndex: match.index,
                matchLength: match[0].length,
              });
            }
          }
        }
      }
    }
    current = walker.nextNode();
  }

  for (const item of candidates) {
    const endOffset = item.matchIndex + item.matchLength;
    const afterText = item.node.splitText(endOffset);
    const badge = document.createElement('span');
    badge.className = GLOSS_CLASS;
    badge.textContent = `(${gloss})`;
    badge.title = `${normalizedTerm}: ${gloss}（点击隐藏）`;
    badge.addEventListener('click', (event) => {
      event.stopPropagation();
      badge.remove();
    });
    afterText.parentNode?.insertBefore(badge, afterText);
  }
}

export function recordAndAnnotateGloss(
  term: string,
  translation: string,
  anchorNode: Node | null,
): string | null {
  if (!isGlossCandidate(term) || !document.body) {
    return null;
  }

  const gloss = normalizeGlossText(term, translation);
  if (!gloss) {
    return null;
  }

  annotateTermInDocument(term.trim(), gloss, anchorNode);
  return gloss;
}

export function applySessionGlossary(entries: SessionGlossaryEntry[]): void {
  for (const entry of entries) {
    if (entry.term && entry.gloss) {
      annotateTermInDocument(entry.term, entry.gloss, null);
    }
  }
}
