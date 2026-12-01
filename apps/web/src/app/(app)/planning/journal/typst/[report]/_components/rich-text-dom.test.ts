import type { RichText } from '@oriachad/shared';
import { describe, expect, it } from 'vitest';
import { domToRichText, richTextToDom } from './rich-text-dom';

describe('rich-text-dom', () => {
  it('round-trips paragraphs, lists, and bold/italic/underline runs in block mode', () => {
    const value: RichText = [
      { kind: 'p', runs: [{ text: 'عادي ' }, { text: 'عريض', bold: true }] },
      { kind: 'li', runs: [{ text: 'مائل', italic: true }, { text: ' مسطر', underline: true }] },
      { kind: 'li', runs: [{ text: 'بند ثان' }] },
    ];
    const root = document.createElement('div');
    root.appendChild(richTextToDom(value, document));

    expect(root.querySelectorAll('p')).toHaveLength(1);
    expect(root.querySelectorAll('ul > li')).toHaveLength(2);
    expect(domToRichText(root, 'block')).toEqual(value);
  });

  it('strips lists and newlines into one paragraph in inline mode', () => {
    const root = document.createElement('div');
    root.innerHTML = '<ul><li><strong>أول</strong></li><li>ثاني\nسطر</li></ul>';

    expect(domToRichText(root, 'inline')).toEqual([
      { kind: 'p', runs: [{ text: 'أول', bold: true }, { text: 'ثاني سطر' }] },
    ]);
  });
});
