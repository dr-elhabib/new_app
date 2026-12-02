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

function collectInlineRuns(node: Node, flags: TextFlags, out: RichRun[]): void {
  if (node.nodeType === 3 /* TEXT_NODE */) {
    pushRun(out, node.textContent ?? '', flags);
    return;
  }
  if (node.nodeType !== 1 /* ELEMENT_NODE */) return;

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  if (tag === 'br') return;

  const nextFlags: TextFlags = {
    bold: flags.bold || tag === 'strong' || tag === 'b',
    italic: flags.italic || tag === 'em' || tag === 'i',
    underline: flags.underline || tag === 'u',
  };

  for (const child of Array.from(el.childNodes)) {
    collectInlineRuns(child, nextFlags, out);
  }
}

function runsOf(node: Node): RichRun[] {
  const runs: RichRun[] = [];
  collectInlineRuns(node, {}, runs);
  return runs.length > 0 ? runs : [{ text: '' }];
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
  const blocks: RichBlock[] = [];
  let inlineBuffer: RichRun[] = [];

  const flushInline = () => {
    if (inlineBuffer.length > 0) {
      blocks.push({ kind: 'p', runs: inlineBuffer });
      inlineBuffer = [];
    }
  };

  for (const child of Array.from(root.childNodes)) {
    if (child.nodeType === 3) {
      collectInlineRuns(child, {}, inlineBuffer);
      continue;
    }
    if (child.nodeType !== 1) continue;
    const tag = (child as HTMLElement).tagName.toLowerCase();

    if (tag === 'ul' || tag === 'ol') {
      flushInline();
      const kind = tag === 'ol' ? 'ol' : 'li';
      for (const item of Array.from(child.childNodes)) {
        if (item.nodeType === 1 && (item as HTMLElement).tagName.toLowerCase() === 'li') {
          blocks.push({ kind, runs: runsOf(item) });
        }
      }
    } else if (tag === 'li') {
      flushInline();
      blocks.push({ kind: 'li', runs: runsOf(child) });
    } else if (tag === 'p' || tag === 'div') {
      flushInline();
      blocks.push({ kind: 'p', runs: runsOf(child) });
    } else {
      collectInlineRuns(child, {}, inlineBuffer);
    }
  }
  flushInline();

  if (cap === 'inline') return normalizeInline(blocks);
  return blocks.length > 0 ? blocks : [{ kind: 'p', runs: [{ text: '' }] }];
}
