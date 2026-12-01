import { CELL, ITEM_TITLE } from './table';

/** Empty table rows the adviser fills by hand (or in «تعديل» mode) before printing. */
export function BlankRows({ rows = 3, cols }: { rows?: number; cols: number }) {
  // Blank rows and cells have no identity: their position is the key.
  return (
    <>
      {Array.from({ length: rows }, (_, row) => (
        <tr key={row} data-testid="blank-row" className="h-7">
          {Array.from({ length: cols }, (_, col) => (
            <td key={col} className={CELL} />
          ))}
        </tr>
      ))}
    </>
  );
}

/** Dotted writing lines for a free-text item. */
export function BlankLines({ lines = 2 }: { lines?: number }) {
  return (
    <div>
      {Array.from({ length: lines }, (_, line) => (
        <div key={line} className="h-7 border-b border-dotted border-slate-400" />
      ))}
    </div>
  );
}

/** A titled item the app holds no data for: its title, then writing lines. */
export function BlankItem({ title, lines = 2 }: { title: string; lines?: number }) {
  return (
    <div>
      <p className={ITEM_TITLE}>{title}</p>
      <BlankLines lines={lines} />
    </div>
  );
}
