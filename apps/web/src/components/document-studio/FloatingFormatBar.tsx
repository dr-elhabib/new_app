'use client';

import { AlignCenter, AlignLeft, AlignRight, RotateCcw } from 'lucide-react';
import type { FieldCapability, FieldStyle } from '@oriachad/shared';

export interface ActiveFormatState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
}

export interface FloatingFormatBarProps {
  label: string;
  capability: FieldCapability;
  anchor: DOMRect;
  isOverridden: boolean;
  activeFormats?: ActiveFormatState;
  fieldStyle?: FieldStyle;
  onFormat(cmd: 'bold' | 'italic' | 'underline' | 'insertUnorderedList' | 'insertOrderedList'): void;
  onStyleChange?(style: FieldStyle): void;
  onRestore(): void;
  onCommit(): void;
}

const BAR_HEIGHT_EST = 44;
const BAR_WIDTH_EST = 460;
const TOPBAR_CLEARANCE = 76;
const GAP = 10;

function computeBarPosition(anchor: DOMRect): { top: number; left: number } {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;

  const fitsAbove = anchor.top - BAR_HEIGHT_EST - GAP >= TOPBAR_CLEARANCE;
  const rawTop = fitsAbove ? anchor.top - BAR_HEIGHT_EST - GAP : anchor.bottom + GAP;
  const top = Math.min(Math.max(rawTop, TOPBAR_CLEARANCE), vh - BAR_HEIGHT_EST - 8);

  const center = anchor.left + anchor.width / 2;
  const rawLeft = center - BAR_WIDTH_EST / 2;
  const left = Math.min(Math.max(rawLeft, 12), Math.max(12, vw - BAR_WIDTH_EST - 12));
  return { top, left };
}

export function FloatingFormatBar({
  label,
  capability,
  anchor,
  isOverridden,
  activeFormats = { bold: false, italic: false, underline: false },
  fieldStyle = {},
  onFormat,
  onStyleChange,
  onRestore,
  onCommit,
}: FloatingFormatBarProps) {
  const { top, left } = computeBarPosition(anchor);
  const delta = fieldStyle.fontSizeDelta ?? 0;

  return (
    <div
      role="toolbar"
      aria-label="شريط تنسيق الحقل"
      onMouseDown={(e) => e.preventDefault()}
      style={{ top: `${top}px`, left: `${left}px` }}
      className="fixed z-50 flex max-w-[calc(100vw-24px)] flex-wrap items-center gap-1 rounded-xl bg-[#0F172A] px-2.5 py-1.5 text-xs text-white shadow-xl ring-1 ring-white/10"
    >
      <span className="max-w-24 truncate text-[11px] font-medium text-slate-300">{label}</span>
      <span className="mx-0.5 h-3.5 w-px bg-white/15" aria-hidden="true" />

      <button
        type="button"
        aria-label="عريض"
        aria-pressed={activeFormats.bold}
        onClick={() => onFormat('bold')}
        className={[
          'rounded px-1.5 py-0.5 font-bold transition-colors',
          activeFormats.bold ? 'bg-white/20 text-white' : 'text-slate-200 hover:bg-white/15',
        ].join(' ')}
      >
        B
      </button>
      <button
        type="button"
        aria-label="مائل"
        aria-pressed={activeFormats.italic}
        onClick={() => onFormat('italic')}
        className={[
          'rounded px-1.5 py-0.5 italic transition-colors',
          activeFormats.italic ? 'bg-white/20 text-white' : 'text-slate-200 hover:bg-white/15',
        ].join(' ')}
      >
        I
      </button>
      <button
        type="button"
        aria-label="تسطير"
        aria-pressed={activeFormats.underline}
        onClick={() => onFormat('underline')}
        className={[
          'rounded px-1.5 py-0.5 underline transition-colors',
          activeFormats.underline ? 'bg-white/20 text-white' : 'text-slate-200 hover:bg-white/15',
        ].join(' ')}
      >
        U
      </button>

      {capability === 'block' && (
        <>
          <button
            type="button"
            aria-label="قائمة نقطية"
            onClick={() => onFormat('insertUnorderedList')}
            className="rounded px-1.5 py-0.5 text-slate-200 hover:bg-white/15"
          >
            •
          </button>
          <button
            type="button"
            aria-label="قائمة مرقمة"
            onClick={() => onFormat('insertOrderedList')}
            className="rounded px-1.5 py-0.5 text-[11px] text-slate-200 hover:bg-white/15"
          >
            1.
          </button>
        </>
      )}

      {onStyleChange && (
        <>
          <span className="mx-0.5 h-3.5 w-px bg-white/15" aria-hidden="true" />
          <button
            type="button"
            aria-label="محاذاة لليمين"
            aria-pressed={fieldStyle.align === 'right'}
            onClick={() => onStyleChange({ align: 'right' })}
            className={[
              'rounded p-1 transition-colors',
              fieldStyle.align === 'right' ? 'bg-white/20 text-white' : 'text-slate-200 hover:bg-white/15',
            ].join(' ')}
          >
            <AlignRight className="size-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="توسيط"
            aria-pressed={fieldStyle.align === 'center'}
            onClick={() => onStyleChange({ align: 'center' })}
            className={[
              'rounded p-1 transition-colors',
              fieldStyle.align === 'center' ? 'bg-white/20 text-white' : 'text-slate-200 hover:bg-white/15',
            ].join(' ')}
          >
            <AlignCenter className="size-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="محاذاة لليسار"
            aria-pressed={fieldStyle.align === 'left'}
            onClick={() => onStyleChange({ align: 'left' })}
            className={[
              'rounded p-1 transition-colors',
              fieldStyle.align === 'left' ? 'bg-white/20 text-white' : 'text-slate-200 hover:bg-white/15',
            ].join(' ')}
          >
            <AlignLeft className="size-3" aria-hidden="true" />
          </button>

          <span className="mx-0.5 h-3.5 w-px bg-white/15" aria-hidden="true" />
          <button
            type="button"
            aria-label="تصغير الخط"
            disabled={delta <= -1}
            onClick={() => onStyleChange({ fontSizeDelta: delta === 1 ? 0 : -1 })}
            className="rounded px-1.5 py-0.5 text-[11px] font-semibold text-slate-200 hover:bg-white/15 disabled:opacity-40"
          >
            A-
          </button>
          <button
            type="button"
            aria-label="تكبير الخط"
            disabled={delta >= 1}
            onClick={() => onStyleChange({ fontSizeDelta: delta === -1 ? 0 : 1 })}
            className="rounded px-1.5 py-0.5 text-[11px] font-semibold text-slate-200 hover:bg-white/15 disabled:opacity-40"
          >
            A+
          </button>
        </>
      )}

      <span className="mx-0.5 h-3.5 w-px bg-white/15" aria-hidden="true" />

      {isOverridden && (
        <button
          type="button"
          onClick={onRestore}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-amber-300 hover:bg-white/10"
        >
          <RotateCcw className="size-3" aria-hidden="true" />
          <span>الأصل</span>
        </button>
      )}
      <button
        type="button"
        onClick={onCommit}
        className="rounded-lg bg-[#10B981] px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-[#059669]"
      >
        تم
      </button>
    </div>
  );
}
