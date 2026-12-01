import { CELL, HEAD_ROW } from './table';

/** A one-row table header; column labels are unique within a table, so they are the keys. */
export function TableHead({ columns }: { columns: readonly string[] }) {
  return (
    <thead>
      <tr className={HEAD_ROW}>
        {columns.map((c) => (
          <th key={c} className={CELL}>{c}</th>
        ))}
      </tr>
    </thead>
  );
}
