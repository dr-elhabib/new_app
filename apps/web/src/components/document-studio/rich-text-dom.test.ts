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

describe('rich-text-dom line breaks and containers', () => {
  const parse = (html: string, cap: 'block' | 'inline') => {
    const root = document.createElement('div');
    root.innerHTML = html;
    return domToRichText(root, cap);
  };

  it('splits a block field into paragraphs at <br>, ignoring the trailing placeholder <br>', () => {
    expect(parse('foo<br>bar', 'block')).toEqual([
      { kind: 'p', runs: [{ text: 'foo' }] },
      { kind: 'p', runs: [{ text: 'bar' }] },
    ]);
    expect(parse('<p>أول<br><strong>ثان</strong><br></p>', 'block')).toEqual([
      { kind: 'p', runs: [{ text: 'أول' }] },
      { kind: 'p', runs: [{ text: 'ثان', bold: true }] },
    ]);
  });

  it('keeps an empty line typed as <div><br></div>', () => {
    expect(parse('<div>أ</div><div><br></div><div>ب</div>', 'block')).toEqual([
      { kind: 'p', runs: [{ text: 'أ' }] },
      { kind: 'p', runs: [{ text: '' }] },
      { kind: 'p', runs: [{ text: 'ب' }] },
    ]);
  });

  it('turns <br> into a space in an inline field', () => {
    expect(parse('foo<br>bar', 'inline')).toEqual([{ kind: 'p', runs: [{ text: 'foo bar' }] }]);
  });

  it('keeps a list nested in div/span containers', () => {
    expect(parse('<div><ul><li>أ</li><li>ب</li></ul></div><span><ol><li>ج</li></ol></span>', 'block')).toEqual([
      { kind: 'li', runs: [{ text: 'أ' }] },
      { kind: 'li', runs: [{ text: 'ب' }] },
      { kind: 'ol', runs: [{ text: 'ج' }] },
    ]);
  });

  it('keeps list items whose text sits in a paragraph', () => {
    expect(parse('<ul><li><p>أ</p></li><li></li></ul>', 'block')).toEqual([
      { kind: 'li', runs: [{ text: 'أ' }] },
      { kind: 'li', runs: [{ text: '' }] },
    ]);
  });
});
