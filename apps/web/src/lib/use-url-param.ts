'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

const EMPTY = new URLSearchParams('');

/** URL is the source of truth for a filter: read it, write it, and delete it at the default. */
export function useUrlParam(key: string, fallback = ''): [string, (value: string) => void] {
  const params = useSearchParams() ?? EMPTY;
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const value = params.get(key) ?? fallback;

  const setValue = useCallback(
    (next: string) => {
      const search = new URLSearchParams(params.toString());
      if (next === fallback || next === '') search.delete(key);
      else search.set(key, next);
      const query = search.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [params, pathname, router, key, fallback],
  );

  return [value, setValue];
}
