'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { plainText, type CustomDocumentBlock, type FieldBox, type RichText } from '@oriachad/shared';
import type { DocumentSectionDef, DocumentTableDef } from './types';

const TABLE_ANCHOR_PREFIX: Record<string, string[]> = {
  sector: ['sector.h.level'],
  'info-students': ['info.students.caption'],
  'info-teachers': ['info.teachers.caption'],
  guidance: ['guidance.h.activity'],
  'care-sample': ['care.sample.caption'],
};

interface OnPageActionsProps {
  pageNumber: number;
  pageFields: FieldBox[];
  pageWidthPt: number;
  scale: number;
  sections: readonly DocumentSectionDef[];
  editableTables: readonly DocumentTableDef[];
  narrativeSections: readonly string[];
  customBlocks: Record<string, CustomDocumentBlock[]>;
  highlightFields: boolean;
  onAddTableRow(tableId: string, colCount: number): void;
  onDeleteTableRow(tableId: string, rowKey: string): void;
  onAddCustomBlock(sectionId: string, blockType: CustomDocumentBlock['type'], content: RichText): void;
  onMoveCustomBlock(sectionId: string, blockId: string, dir: -1 | 1): void;
  onDeleteCustomBlock(sectionId: string, blockId: string): void;
  onHideField?(id: string): void;
}

export function OnPageActions({
  pageNumber,
  pageFields,
  pageWidthPt,
  scale,
  sections,
  editableTables,
  narrativeSections,
  customBlocks,
  highlightFields,
  onAddTableRow,
  onDeleteTableRow,
  onAddCustomBlock,
  onMoveCustomBlock,
  onDeleteCustomBlock,
  onHideField,
}: OnPageActionsProps) {
  const [composerSection, setComposerSection] = useState<string | null>(null);
  const [blockType, setBlockType] = useState<CustomDocumentBlock['type']>('paragraph');
  const [blockText, setBlockText] = useState('');

  const submitBlock = (sectionId: string) => {
    const trimmed = blockText.trim();
    if (!trimmed) return;
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const kind = blockType === 'bullets' ? 'li' : blockType === 'numbered' ? 'ol' : 'p';
    onAddCustomBlock(
      sectionId,
      blockType,
      lines.map((line) => ({ kind, runs: [{ text: line }] })),
    );
    setBlockText('');
    setComposerSection(null);
  };

  const infoStudentTaskIds = new Set(
    pageFields.filter((f) => f.id.startsWith('activity.') && f.id.endsWith('.num')).map((f) => f.id.slice(0, -4)),
  );

  const rowDeleteTargets: Array<{ tableId: string; rowKey: string; y: number; key: string }> = [];
  for (const tbl of editableTables) {
    for (const f of pageFields) {
      if (f.id.startsWith(`added.${tbl.id}.`) && f.id.endsWith('.1')) {
        const rowId = f.id.split('.')[2];
        if (rowId) rowDeleteTargets.push({ tableId: tbl.id, rowKey: rowId, y: f.y, key: f.id });
        continue;
      }
      if (tbl.id === 'sector') {
        if (f.id.startsWith('sector.') && f.id.endsWith('.girls') && !f.id.startsWith('sector.h.')) {
          rowDeleteTargets.push({ tableId: tbl.id, rowKey: f.id, y: f.y, key: `${tbl.id}:${f.id}` });
        }
      } else if (tbl.id === 'info-students') {
        if (
          (!f.id.startsWith('info.h.') && f.id.endsWith('.num')) ||
          (f.id.startsWith('info.students.blank.') && f.id.endsWith('.1'))
        ) {
          rowDeleteTargets.push({ tableId: tbl.id, rowKey: f.id, y: f.y, key: `${tbl.id}:${f.id}` });
        }
      } else if (tbl.id === 'info-teachers') {
        if (f.id.startsWith('info.teachers.blank.') && f.id.endsWith('.1')) {
          rowDeleteTargets.push({ tableId: tbl.id, rowKey: f.id, y: f.y, key: `${tbl.id}:${f.id}` });
        }
      } else if (tbl.id === 'guidance') {
        const isGuidanceTask =
          f.id.startsWith('activity.') &&
          f.id.endsWith('.title') &&
          !infoStudentTaskIds.has(f.id.slice(0, -6));
        if (isGuidanceTask || (f.id.startsWith('guidance.blank.') && f.id.endsWith('.1'))) {
          rowDeleteTargets.push({ tableId: tbl.id, rowKey: f.id, y: f.y, key: `${tbl.id}:${f.id}` });
        }
      } else if (tbl.id === 'care-sample') {
        if (f.id.startsWith('care.sample.blank.') && f.id.endsWith('.1')) {
          rowDeleteTargets.push({ tableId: tbl.id, rowKey: f.id, y: f.y, key: `${tbl.id}:${f.id}` });
        }
      }
    }
  }

  return (
    <>
      {/* Section Heading Actions (on hover or highlightFields) */}
      {sections
        .filter((sec) => narrativeSections.includes(sec.id) && sec.anchorFieldId)
        .map((sec) => {
          const anchorField = pageFields.find((f) => f.id === sec.anchorFieldId);
          if (!anchorField) return null;
          const insetInlineStart = (pageWidthPt - anchorField.x - anchorField.w) * scale;
          const top = Math.max(4, anchorField.y * scale - 22);
          const secBlocks = customBlocks[sec.id] ?? [];

          return (
            <div
              key={`sec-act-${pageNumber}-${sec.id}`}
              style={{ insetInlineStart: `${insetInlineStart}px`, top: `${top}px` }}
              className={[
                'absolute z-20 flex items-center gap-1 transition-opacity',
                highlightFields || composerSection === sec.id
                  ? 'opacity-100'
                  : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100',
              ].join(' ')}
            >
              <button
                type="button"
                onClick={() => setComposerSection((cur) => (cur === sec.id ? null : sec.id))}
                className="inline-flex items-center gap-1 rounded-md border border-[#1E3A5F]/25 bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-[#1E3A5F] shadow-xs hover:bg-[#EBF2FA]"
              >
                <Plus className="size-3" aria-hidden="true" />
                <span>إضافة فقرة / ملاحظة</span>
                {secBlocks.length > 0 && (
                  <span className="rounded-full bg-[#1E3A5F] px-1 text-[9px] text-white tabular-nums">
                    {secBlocks.length}
                  </span>
                )}
              </button>

              {composerSection === sec.id && (
                <div
                  role="dialog"
                  aria-label={`إضافة فقرة إلى ${sec.label}`}
                  className="absolute top-7 start-0 z-40 w-72 rounded-xl border border-border bg-white p-3 shadow-xl"
                >
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-800">
                    <span>إضافة إلى {sec.label}</span>
                    <button
                      type="button"
                      aria-label="إغلاق"
                      onClick={() => setComposerSection(null)}
                      className="rounded px-1 text-slate-400 hover:text-slate-700"
                    >
                      ×
                    </button>
                  </div>
                  <select
                    aria-label="نوع الفقرة"
                    value={blockType}
                    onChange={(e) => setBlockType(e.target.value as CustomDocumentBlock['type'])}
                    className="mb-2 w-full rounded-lg border border-[#E5E7EB] bg-white px-2 py-1 text-xs"
                  >
                    <option value="paragraph">فقرة نصية</option>
                    <option value="bullets">قائمة نقطية</option>
                    <option value="numbered">قائمة مرقمة</option>
                    <option value="callout">ملاحظة مميزة</option>
                  </select>
                  <textarea
                    rows={2}
                    value={blockText}
                    onChange={(e) => setBlockText(e.target.value)}
                    placeholder="اكتب النص المراد إضافته..."
                    className="mb-2 w-full rounded-lg border border-[#E5E7EB] p-2 text-xs focus-visible:border-[#1E3A5F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]/20"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setComposerSection(null)}
                      className="rounded-md border border-[#E5E7EB] px-2.5 py-1 text-[11px] text-slate-600 hover:bg-slate-50"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      disabled={!blockText.trim()}
                      onClick={() => submitBlock(sec.id)}
                      className="rounded-md bg-[#1E3A5F] px-3 py-1 text-[11px] font-medium text-white hover:bg-[#162C49] disabled:opacity-45"
                    >
                      إضافة
                    </button>
                  </div>

                  {secBlocks.length > 0 && (
                    <div className="mt-2.5 flex flex-col gap-1 border-t border-[#E5E7EB] pt-2">
                      {secBlocks.map((blk, i) => (
                        <div
                          key={blk.id}
                          className="flex items-center justify-between gap-1 rounded bg-slate-50 px-2 py-1 text-[11px]"
                        >
                          <span className="min-w-0 flex-1 truncate">{plainText(blk.content)}</span>
                          <button
                            type="button"
                            aria-label="تحريك لأعلى"
                            disabled={i === 0}
                            onClick={() => onMoveCustomBlock(sec.id, blk.id, -1)}
                            className="p-0.5 text-slate-500 hover:text-slate-900 disabled:opacity-30"
                          >
                            <ArrowUp className="size-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label="تحريك لأسفل"
                            disabled={i === secBlocks.length - 1}
                            onClick={() => onMoveCustomBlock(sec.id, blk.id, 1)}
                            className="p-0.5 text-slate-500 hover:text-slate-900 disabled:opacity-30"
                          >
                            <ArrowDown className="size-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label="حذف الفقرة"
                            onClick={() => onDeleteCustomBlock(sec.id, blk.id)}
                            className="p-0.5 text-rose-600 hover:text-rose-800"
                          >
                            <Trash2 className="size-3" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

      {/* Editable Table "+ إضافة سطر" Pills */}
      {editableTables.map((tbl) => {
        const prefixes = TABLE_ANCHOR_PREFIX[tbl.id] ?? [];
        const anchor = pageFields.find((f) => prefixes.some((p) => f.id === p));
        if (!anchor) return null;
        const top = Math.max(4, anchor.y * scale - 20);
        return (
          <button
            key={`tbl-act-${pageNumber}-${tbl.id}`}
            type="button"
            onClick={() => onAddTableRow(tbl.id, tbl.cols)}
            style={{ insetInlineEnd: '14px', top: `${top}px` }}
            className={[
              'absolute z-20 inline-flex items-center gap-1 rounded-md border border-[#1E3A5F]/25 bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-[#1E3A5F] shadow-xs transition-opacity hover:bg-[#EBF2FA]',
              highlightFields ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100',
            ].join(' ')}
          >
            <Plus className="size-3" aria-hidden="true" />
            <span>إضافة سطر</span>
          </button>
        );
      })}

      {/* Table Row Delete Handles (original & added rows) */}
      {rowDeleteTargets.map((target, idx) => (
        <button
          key={`del-row-${target.key}-${idx}`}
          type="button"
          aria-label="حذف السطر"
          title="حذف السطر"
          onClick={() => onDeleteTableRow(target.tableId, target.rowKey)}
          style={{ insetInlineEnd: '6px', top: `${target.y * scale}px` }}
          className={[
            'absolute z-20 rounded bg-white/95 p-0.5 text-rose-600 shadow-xs ring-1 ring-rose-200 transition-opacity hover:bg-rose-50',
            highlightFields ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100',
          ].join(' ')}
        >
          <Trash2 className="size-3" aria-hidden="true" />
        </button>
      ))}

      {/* Response / Narrative Box Remove Handles */}
      {onHideField &&
        pageFields
          .filter((f) => f.rich === 'block')
          .map((f, idx) => (
            <button
              key={`del-box-${pageNumber}-${f.id}-${idx}`}
              type="button"
              aria-label="حذف الخانة"
              title="إزالة هذه الخانة من المستند"
              onClick={() => onHideField(f.id)}
              style={{ insetInlineEnd: '22px', top: `${Math.max(4, (f.y - 20) * scale)}px` }}
              className={[
                'absolute z-20 rounded bg-white/95 p-0.5 text-rose-600 shadow-xs ring-1 ring-rose-200 transition-opacity hover:bg-rose-50',
                highlightFields ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100',
              ].join(' ')}
            >
              <Trash2 className="size-3" aria-hidden="true" />
            </button>
          ))}
    </>
  );
}
