import type { FieldCapability, RichBlock, RichRun, RichText } from '@oriachad/shared';

interface TextFlags {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
}

function appendRuns(parent: Node, runs: readonly RichRun[], doc: Document): void {
  for (const run of runs) {
    let node: Node = doc.createTextNode(run.text);
    if (run.underline) {
      const u = doc.createElement('u');
      u.appendChild(node);
      node = u;
    }
    if (run.italic) {
      const em = doc.createElement('em');
      em.appendChild(node);
      node = em;
    }
    if (run.bold) {
      const strong = doc.createElement('strong');
      strong.appendChild(node);
      node = strong;
    }
    parent.appendChild(node);
  }
}

export function richTextToDom(value: RichText, doc: Document): DocumentFragment {
  const frag = doc.createDocumentFragment();
  let listEl: HTMLUListElement | HTMLOListElement | null = null;
  let listKind: 'li' | 'ol' | null = null;

  for (const block of value) {
    if (block.kind === 'li' || block.kind === 'ol') {
      if (!listEl || listKind !== block.kind) {
        listEl = doc.createElement(block.kind === 'ol' ? 'ol' : 'ul');
        listKind = block.kind;
        frag.appendChild(listEl);
      }
      const li = doc.createElement('li');
      appendRuns(li, block.runs, doc);
      listEl.appendChild(li);
    } else {
      listEl = null;
      listKind = null;
      const p = doc.createElement('p');
      appendRuns(p, block.runs, doc);
      frag.appendChild(p);
    }
  }

  return frag;
}

function sameFlags(a: RichRun, b: RichRun): boolean {
  return (
    Boolean(a.bold) === Boolean(b.bold) &&
    Boolean(a.italic) === Boolean(b.italic) &&
    Boolean(a.underline) === Boolean(b.underline)
  );
}

function pushRun(runs: RichRun[], text: string, flags: TextFlags): void {
  if (!text) return;
  const next: RichRun = { text };
  if (flags.bold) next.bold = true;
  if (flags.italic) next.italic = true;
  if (flags.underline) next.underline = true;

  const prev = runs.at(-1);
  if (prev && sameFlags(prev, next)) {
    prev.text += next.text;
  } else {
    runs.push(next);
  }
}

type BlockKind = RichBlock['kind'];

/** Elements that start their own block (paragraph or list item) in a block field. */
const BLOCK_TAGS = new Set(['p', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'section', 'article', 'pre']);

/**
 * Walks an editor's DOM into blocks. Inline formatting carries down through any element, so a
 * list wrapped in a `<div>` or `<span>` stays a list. In a block field `<br>` ends the current
 * block (a trailing `<br>` is the browser's caret placeholder and adds nothing); in an inline
 * field it is a space.
 */
class BlockCollector {
  readonly blocks: RichBlock[] = [];
  private runs: RichRun[] = [];
  private endedByBreak = false;

  constructor(private readonly cap: FieldCapability) {}

  /** Ends the current block; `force` keeps it even when empty (a line break). */
  flush(kind: BlockKind, force = false): void {
    if (this.runs.length > 0 || force) {
      this.blocks.push({ kind, runs: this.runs.length > 0 ? this.runs : [{ text: '' }] });
    }
    this.runs = [];
  }

  walk(node: Node, flags: TextFlags, kind: BlockKind): void {
    if (node.nodeType === 3 /* TEXT_NODE */) {
      const text = node.textContent ?? '';
      if (text) this.endedByBreak = false;
      pushRun(this.runs, text, flags);
      return;
    }
    if (node.nodeType !== 1 /* ELEMENT_NODE */) return;

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'br') {
      if (this.cap === 'inline') {
        pushRun(this.runs, ' ', flags);
      } else {
        this.flush(kind, true);
        this.endedByBreak = true;
      }
      return;
    }

    const nextFlags: TextFlags = {
      bold: flags.bold || tag === 'strong' || tag === 'b',
      italic: flags.italic || tag === 'em' || tag === 'i',
      underline: flags.underline || tag === 'u',
    };

    if (tag === 'ul' || tag === 'ol') {
      this.walkBlock(el, nextFlags, tag === 'ol' ? 'ol' : 'li', false);
    } else if (tag === 'li') {
      this.walkBlock(el, nextFlags, kind === 'p' ? 'li' : kind, true);
    } else if (BLOCK_TAGS.has(tag)) {
      this.walkBlock(el, nextFlags, kind, true);
    } else {
      for (const child of Array.from(el.childNodes)) this.walk(child, nextFlags, kind);
    }
  }

  /** Walks a block element; `ownBlock` makes it yield at least one (possibly empty) block. */
  private walkBlock(el: HTMLElement, flags: TextFlags, kind: BlockKind, ownBlock: boolean): void {
    this.flush(kind);
    const before = this.blocks.length;
    this.endedByBreak = false;
    for (const child of Array.from(el.childNodes)) this.walk(child, flags, kind);
    const trailingBreak = this.endedByBreak && this.runs.length === 0;
    this.flush(kind, ownBlock && this.blocks.length === before && !trailingBreak);
    this.endedByBreak = false;
  }

  finish(): void {
    this.flush('p');
  }
}

function normalizeInline(blocks: RichBlock[]): RichText {
  const merged: RichRun[] = [];
  for (const block of blocks) {
    for (const run of block.runs) {
      const cleaned = run.text.replace(/\r?\n+/g, ' ');
      pushRun(merged, cleaned, run);
    }
  }
  return [{ kind: 'p', runs: merged.length > 0 ? merged : [{ text: '' }] }];
}

export function domToRichText(root: HTMLElement, cap: FieldCapability): RichText {
  const collector = new BlockCollector(cap);
  for (const child of Array.from(root.childNodes)) collector.walk(child, {}, 'p');
  collector.finish();
  const { blocks } = collector;

  if (cap === 'inline') return normalizeInline(blocks);
  return blocks.length > 0 ? blocks : [{ kind: 'p', runs: [{ text: '' }] }];
}
