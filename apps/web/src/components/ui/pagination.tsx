import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './button';

export function Pagination({
  page,
  pageCount,
  onPageChange,
  totalItems,
}: {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  totalItems?: number;
}) {
  const last = Math.max(pageCount, 1);
  return (
    <nav
      aria-label="تصفح الصفحات"
      className="mt-4 flex flex-wrap items-center justify-between gap-2"
    >
      <p className="text-sm text-muted-foreground">
        صفحة {page} من {last}
        {typeof totalItems === 'number' ? ` — ${totalItems} عنصراً` : null}
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="السابق"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronRight aria-hidden="true" className="size-4" />
          السابق
        </Button>
        <span
          aria-current="page"
          className="min-w-8 rounded-md bg-secondary px-2 py-1 text-center text-sm font-medium text-secondary-foreground"
        >
          {page}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="التالي"
          disabled={page >= last}
          onClick={() => onPageChange(page + 1)}
        >
          التالي
          <ChevronLeft aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </nav>
  );
}
