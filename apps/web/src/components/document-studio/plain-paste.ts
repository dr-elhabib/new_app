import type { FieldCapability } from '@oriachad/shared';
import { escapeHtml } from '@/lib/escape-html';

/** The deepest last element of `root` a caret can sit in (not inside a `<br>`). */
function lastTextContainer(root: HTMLElement): Node {
  let target: Node = root;
  while (target.lastChild && target.lastChild.nodeType === 1 && (target.lastChild as Element).tagName !== 'BR') {
    target = target.lastChild;
  }
  return target;
}

function caretRange(root: HTMLElement): { selection: Selection | null; range: Range } {
  const doc = root.ownerDocument;
  const selection = doc.getSelection();
  if (selection && selection.rangeCount > 0) {
    const current = selection.getRangeAt(0);
    if (root.contains(current.commonAncestorContainer)) return { selection, range: current };
  }
  const range = doc.createRange();
  range.selectNodeContents(lastTextContainer(root));
  range.collapse(false);
  return { selection, range };
}

/**
 * Inserts clipboard text into an inline editor as plain text, so formatting from the source
 * (e.g. the `<b style="font-weight:normal">` wrapper Google Docs adds) never leaks in. Lines
 * become `<br>`-separated in a block field (one block each) and are joined by a space in an
 * inline field.
 */
export function insertPlainText(root: HTMLElement, text: string, cap: FieldCapability): void {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const doc = root.ownerDocument;

  if (cap === 'inline') {
    const line = lines.join(' ');
    if (typeof doc.execCommand === 'function' && doc.execCommand('insertText', false, line)) return;
    insertNodes(root, [doc.createTextNode(line)]);
    return;
  }

  // insertHTML keeps the browser's own undo; the markup is escaped text and <br> only.
  const html = lines.map(escapeHtml).join('<br>');
  if (typeof doc.execCommand === 'function' && doc.execCommand('insertHTML', false, html)) return;

  const nodes: Node[] = [];
  lines.forEach((line, i) => {
    if (i > 0) nodes.push(doc.createElement('br'));
    if (line) nodes.push(doc.createTextNode(line));
  });
  insertNodes(root, nodes);
}

function insertNodes(root: HTMLElement, nodes: readonly Node[]): void {
  const { selection, range } = caretRange(root);
  range.deleteContents();
  const frag = root.ownerDocument.createDocumentFragment();
  for (const node of nodes) frag.appendChild(node);
  const last = nodes.at(-1);
  range.insertNode(frag);
  if (last && selection) {
    range.setStartAfter(last);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
  }
}
