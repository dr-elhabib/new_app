import { describe, expect, it } from 'vitest';
import { parseInline, parseMarkdown } from './markdown';

describe('parseMarkdown', () => {
  it('splits headings, paragraphs and lists', () => {
    expect(parseMarkdown('# عنوان\n\nفقرة أولى\nتكملة\n\n- بند 1\n- بند 2\n\n1. أولًا\n2. ثانيًا')).toEqual([
      { type: 'heading', level: 1, text: 'عنوان' },
      { type: 'paragraph', text: 'فقرة أولى تكملة' },
      { type: 'list', ordered: false, items: ['بند 1', 'بند 2'] },
      { type: 'list', ordered: true, items: ['أولًا', 'ثانيًا'] },
    ]);
  });

  it('ignores empty input', () => {
    expect(parseMarkdown('')).toEqual([]);
    expect(parseMarkdown('\n\n')).toEqual([]);
  });
});

describe('parseInline', () => {
  it('marks bold spans and leaves everything else as text, never HTML', () => {
    expect(parseInline('اضغط **تم** ثم <script>x</script>')).toEqual([
      { bold: false, text: 'اضغط ' },
      { bold: true, text: 'تم' },
      { bold: false, text: ' ثم <script>x</script>' },
    ]);
  });
});
