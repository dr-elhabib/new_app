import { parseInline, parseMarkdown } from './markdown';

function Inline({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((s, i) => (s.bold ? <strong key={i}>{s.text}</strong> : <span key={i}>{s.text}</span>))}
    </>
  );
}

/** Renders a help article body as React elements; never injects HTML. */
export function Markdown({ source }: { source: string }) {
  return (
    <div className="space-y-3 text-sm leading-7">
      {parseMarkdown(source).map((b, i) => {
        if (b.type === 'heading') {
          return (
            <h3 key={i} className={b.level === 1 ? 'text-lg font-bold' : 'font-semibold'}>
              <Inline text={b.text} />
            </h3>
          );
        }
        if (b.type === 'list') {
          const Tag = b.ordered ? 'ol' : 'ul';
          return (
            <Tag key={i} className={`${b.ordered ? 'list-decimal' : 'list-disc'} ps-5 space-y-1`}>
              {b.items.map((it, j) => (
                <li key={j}>
                  <Inline text={it} />
                </li>
              ))}
            </Tag>
          );
        }
        return (
          <p key={i}>
            <Inline text={b.text} />
          </p>
        );
      })}
    </div>
  );
}
