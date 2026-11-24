'use client';

import type * as React from 'react';
import { cn } from '@/lib/utils';
import { ListPageAlert } from './ListPageAlert';
import { ListPageCard } from './ListPageCard';
import { ListPageHeader } from './ListPageHeader';
import { ListPageKanban } from './ListPageKanban';
import { ListPageKpiCard, ListPageKpiRow } from './ListPageKpiRow';
import { ListPagePagination } from './ListPagePagination';
import { ListPageRowActions } from './ListPageRowActions';
import { ListPageTable } from './ListPageTable';
import { ListPageToolbar } from './ListPageToolbar';

export interface ListPageProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Composable ListPage shell with subcomponents:
 * Header, Alert, KpiRow/KpiCard, Card, Toolbar, Table, Kanban, Pagination.
 */
function ListPageRoot({ children, className }: ListPageProps) {
  return <div className={cn('space-y-5', className)}>{children}</div>;
}

export const ListPage = Object.assign(ListPageRoot, {
  Header: ListPageHeader,
  Alert: ListPageAlert,
  KpiRow: ListPageKpiRow,
  KpiCard: ListPageKpiCard,
  Card: ListPageCard,
  Toolbar: ListPageToolbar,
  Table: ListPageTable,
  Kanban: ListPageKanban,
  Pagination: ListPagePagination,
  RowActions: ListPageRowActions,
});
