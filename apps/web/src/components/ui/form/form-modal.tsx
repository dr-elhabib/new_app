'use client';

import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { OdooNotebook } from '@/components/odoo/layout/OdooNotebook';
import { cn } from '@/lib/utils';

export interface FormModalTab {
  id: string;
  label: string;
  content: React.ReactNode;
  badge?: string | number;
  icon?: React.ReactNode;
}

export interface FormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  yearLabel?: string;
  identity?: React.ReactNode;
  tabs?: FormModalTab[];
  tabsVariant?: 'underline' | 'pill';
  children?: React.ReactNode;
  onSubmit: (e: React.FormEvent) => void;
  submitting?: boolean;
  error?: string | null;
  showSaveAndNew?: boolean;
  onSaveAndNew?: () => void;
  submitLabel?: string;
  /** Width tier: sm 440px, md 620px (default), lg 800px, xl 980px. */
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizeClass: Record<NonNullable<FormModalProps['size']>, string> = {
  sm: 'max-w-[440px]',
  md: 'max-w-[620px]',
  lg: 'max-w-[800px]',
  xl: 'max-w-[980px]',
};

export function FormModal({
  open,
  onOpenChange,
  title,
  description,
  yearLabel,
  identity,
  tabs,
  tabsVariant = 'underline',
  children,
  onSubmit,
  submitting,
  error,
  showSaveAndNew,
  onSaveAndNew,
  submitLabel = 'حفظ',
  size = 'md',
  className,
}: FormModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn('flex max-h-[92vh] w-full flex-col gap-0 p-0 rounded-2xl overflow-visible', sizeClass[size], className)}
      >
        {/* Sticky header */}
        <div className="flex items-start justify-between gap-3 border-b border-border/80 px-6 py-4">
          <div>
            <DialogTitle className="font-display text-lg font-bold text-foreground">{title}</DialogTitle>
            {description && (
              <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
            )}
          </div>
          {yearLabel && (
            <Badge variant="secondary" className="tabular-nums">
              {yearLabel}
            </Badge>
          )}
          {/* DialogContent renders its own close (×) button. */}
        </div>

        {identity && <div className="px-6 pt-4">{identity}</div>}

        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-4 pb-6">
            {error && (
              <div className="mb-4 rounded-xl bg-destructive/15 p-3 text-sm font-medium text-destructive">
                {error}
              </div>
            )}
            {tabs ? (
              <OdooNotebook
                variant={tabsVariant}
                tabs={tabs.map((t) => ({ id: t.id, label: t.label, content: t.content, badge: t.badge, icon: t.icon }))}
              />
            ) : (
              children
            )}
          </div>

          {/* Sticky footer */}
          <div className="flex items-center justify-between gap-2 rounded-b-2xl border-t border-border/80 bg-surface-raised px-6 py-3.5">
            <span className="text-xs text-muted-foreground">
              <span className="text-destructive font-bold">*</span> حقول إجبارية
            </span>
            <div className="ms-auto flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl px-4 text-xs font-medium"
                onClick={() => onOpenChange(false)}
                disabled={submitting}
              >
                إلغاء
              </Button>
              {showSaveAndNew && (
                <Button
                  type="button"
                  variant="secondary"
                  className="rounded-xl px-4 text-xs font-semibold bg-sky-50 text-sky-800 border border-sky-200/80 hover:bg-sky-100 transition-colors"
                  onClick={onSaveAndNew}
                  disabled={submitting}
                >
                  حفظ وإضافة آخر
                </Button>
              )}
              <Button
                type="submit"
                disabled={submitting}
                className="rounded-xl px-5 text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm"
              >
                {submitting ? (
                  <>
                    <Loader2 className="me-2 h-4 w-4 animate-spin" />
                    جاري الحفظ…
                  </>
                ) : (
                  submitLabel
                )}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
