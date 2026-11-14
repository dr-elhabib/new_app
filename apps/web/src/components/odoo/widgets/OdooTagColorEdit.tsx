import * as React from 'react';
import { Check, Trash2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ODOO_COLORS } from '../inputs/OdooColorPicker';

export interface OdooTag {
  id: string;
  label: string;
  color?: number;
}

export interface OdooTagColorEditProps {
  tag: OdooTag;
  onUpdate: (tag: OdooTag) => void;
  onDelete?: (id: string) => void;
  isOpen: boolean;
  onClose: () => void;
  className?: string;
}

export const OdooTagColorEdit: React.FC<OdooTagColorEditProps> = ({
  tag,
  onUpdate,
  onDelete,
  isOpen,
  onClose,
  className,
}) => {
  if (!isOpen) return null;

  const handleLabelChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdate({
      ...tag,
      label: e.target.value,
    });
  };

  const handleColorSelect = (colorIndex: number) => {
    onUpdate({
      ...tag,
      color: colorIndex,
    });
  };

  return (
    <div
      role="dialog"
      aria-label="تعديل الوسم"
      className={cn(
        'z-50 w-64 rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-md transition-colors',
        className
      )}
    >
      <div className="flex items-center justify-between pb-2 border-b border-border/60">
        <span className="text-xs font-semibold text-foreground">تعديل الوسم</span>
        <button
          type="button"
          aria-label="إغلاق"
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground rounded p-1 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mt-2 space-y-3">
        <div>
          <label
            htmlFor={`tag-input-${tag.id}`}
            className="text-xs font-medium text-muted-foreground block mb-1 text-start"
          >
            اسم الوسم
          </label>
          <input
            id={`tag-input-${tag.id}`}
            type="text"
            aria-label="اسم الوسم"
            value={tag.label}
            onChange={handleLabelChange}
            className="w-full h-8 px-2 text-sm rounded border border-input bg-background text-foreground text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
          />
        </div>

        <div>
          <span className="text-xs font-medium text-muted-foreground block mb-1.5 text-start">
            لون الوسم
          </span>
          <div className="grid grid-cols-6 gap-1.5">
            {ODOO_COLORS.map((c) => {
              const isSelected = tag.color === c.index;
              return (
                <button
                  key={c.index}
                  type="button"
                  aria-label={`لون ${c.label}`}
                  title={c.label}
                  onClick={() => handleColorSelect(c.index)}
                  className={cn(
                    'h-7 w-7 rounded-full flex items-center justify-center transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    c.bgClass,
                    c.borderClass,
                    isSelected && 'ring-2 ring-primary ring-offset-1'
                  )}
                >
                  {isSelected && <Check className={cn('h-3.5 w-3.5', c.checkClass)} />}
                </button>
              );
            })}
          </div>
        </div>

        {onDelete && (
          <div className="pt-2 border-t border-border/60 flex justify-end">
            <button
              type="button"
              aria-label="حذف الوسم"
              onClick={() => onDelete(tag.id)}
              className="flex items-center gap-1 text-xs text-destructive hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-destructive rounded px-1.5 py-1"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>حذف الوسم</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
