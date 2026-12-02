import { useEffect, useReducer, useRef, type Dispatch } from 'react';
import {
  DEFAULT_DOCUMENT_LAYOUT,
  documentEditsSchema,
  type CustomDocumentBlock,
  type FieldStyle,
  type DocumentEdits,
  type DocumentLayoutSettings,
  type RichText,
} from '@oriachad/shared';

export interface EditsState {
  edits: DocumentEdits;
  past: DocumentEdits[];
  future: DocumentEdits[];
}

export type EditsAction =
  | { type: 'apply'; id: string; value: RichText }
  | { type: 'restore'; id: string }
  | { type: 'restoreAll' }
  | { type: 'toggleSection'; id: string }
  | { type: 'setAllSections'; hidden: string[] }
  | { type: 'togglePageBreak'; id: string }
  | { type: 'setFieldStyle'; id: string; style: FieldStyle }
  | { type: 'setLayout'; layout: Partial<DocumentLayoutSettings> }
  | { type: 'addTableRow'; tableId: string; colCount: number }
  | { type: 'deleteTableRow'; tableId: string; rowKey: string }
  | { type: 'clearTableEdits'; tableId: string }
  | { type: 'addCustomBlock'; sectionId: string; blockType: CustomDocumentBlock['type']; content: RichText }
  | { type: 'moveCustomBlock'; sectionId: string; blockId: string; dir: -1 | 1 }
  | { type: 'deleteCustomBlock'; sectionId: string; blockId: string }
  | { type: 'hydrate'; edits: DocumentEdits }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'reset' };

const EMPTY_EDITS: DocumentEdits = { overrides: {}, hidden: [] };
const MAX_HISTORY = 50;

export const INITIAL_EDITS_STATE: EditsState = {
  edits: EMPTY_EDITS,
  past: [],
  future: [],
};

export function hasAnyEdits(edits: DocumentEdits): boolean {
  return (
    Object.keys(edits.overrides).length > 0 ||
    edits.hidden.length > 0 ||
    Object.keys(edits.fieldStyles ?? {}).length > 0 ||
    Object.keys(edits.tableEdits ?? {}).length > 0 ||
    Object.keys(edits.customBlocks ?? {}).length > 0 ||
    Object.values(edits.pageBreaksBefore ?? {}).some(Boolean) ||
    (edits.layout !== undefined &&
      JSON.stringify(edits.layout) !== JSON.stringify(DEFAULT_DOCUMENT_LAYOUT))
  );
}

/** The stored draft under `key`, or null when there is none (or it no longer parses). */
function loadStoredEdits(key: string | null): DocumentEdits | null {
  if (key === null || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = documentEditsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function saveStoredEdits(key: string | null, edits: DocumentEdits): void {
  if (key === null || typeof window === 'undefined') return;
  try {
    if (!hasAnyEdits(edits)) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify(edits));
    }
  } catch {
    // ignore storage quota errors
  }
}

function richEqual(a: RichText | undefined, b: RichText): boolean {
  if (!a || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const ba = a[i];
    const bb = b[i];
    if (!ba || !bb || ba.kind !== bb.kind || ba.runs.length !== bb.runs.length) return false;
    for (let j = 0; j < ba.runs.length; j += 1) {
      const ra = ba.runs[j];
      const rb = bb.runs[j];
      if (
        !ra ||
        !rb ||
        ra.text !== rb.text ||
        Boolean(ra.bold) !== Boolean(rb.bold) ||
        Boolean(ra.italic) !== Boolean(rb.italic) ||
        Boolean(ra.underline) !== Boolean(rb.underline)
      ) {
        return false;
      }
    }
  }
  return true;
}

function pushHistory(state: EditsState, nextEdits: DocumentEdits): EditsState {
  return {
    edits: nextEdits,
    past: [...state.past, state.edits].slice(-MAX_HISTORY),
    future: [],
  };
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function editsReducer(s: EditsState, a: EditsAction): EditsState {
  switch (a.type) {
    case 'apply': {
      if (richEqual(s.edits.overrides[a.id], a.value)) return s;
      return pushHistory(s, {
        ...s.edits,
        overrides: { ...s.edits.overrides, [a.id]: a.value },
      });
    }
    case 'restore': {
      const hasOverride = a.id in s.edits.overrides;
      const hasStyle = Boolean(s.edits.fieldStyles?.[a.id]);
      if (!hasOverride && !hasStyle) return s;
      const overrides = { ...s.edits.overrides };
      delete overrides[a.id];
      const fieldStyles = s.edits.fieldStyles ? { ...s.edits.fieldStyles } : undefined;
      if (fieldStyles) delete fieldStyles[a.id];
      return pushHistory(s, {
        ...s.edits,
        overrides,
        ...(fieldStyles && Object.keys(fieldStyles).length > 0 ? { fieldStyles } : { fieldStyles: undefined }),
      });
    }
    case 'restoreAll': {
      if (!hasAnyEdits(s.edits)) return s;
      return pushHistory(s, EMPTY_EDITS);
    }
    case 'toggleSection': {
      const hidden = s.edits.hidden.includes(a.id)
        ? s.edits.hidden.filter((id) => id !== a.id)
        : [...s.edits.hidden, a.id];
      return pushHistory(s, { ...s.edits, hidden });
    }
    case 'setAllSections': {
      return pushHistory(s, { ...s.edits, hidden: [...a.hidden] });
    }
    case 'togglePageBreak': {
      const prev = s.edits.pageBreaksBefore ?? {};
      const next = { ...prev, [a.id]: !prev[a.id] };
      if (!next[a.id]) delete next[a.id];
      return pushHistory(s, { ...s.edits, pageBreaksBefore: next });
    }
    case 'setFieldStyle': {
      const prev = s.edits.fieldStyles ?? {};
      const cur = prev[a.id];
      const merged = { ...cur, ...a.style };
      if (
        (cur?.align ?? undefined) === (merged.align ?? undefined) &&
        (cur?.fontSizeDelta ?? 0) === (merged.fontSizeDelta ?? 0)
      ) {
        return s;
      }
      if (merged.fontSizeDelta === 0) delete merged.fontSizeDelta;
      const next = { ...prev };
      if (!merged.align && !merged.fontSizeDelta) {
        delete next[a.id];
      } else {
        next[a.id] = merged;
      }
      return pushHistory(s, {
        ...s.edits,
        ...(Object.keys(next).length > 0 ? { fieldStyles: next } : { fieldStyles: undefined }),
      });
    }
    case 'setLayout': {
      const current = s.edits.layout ?? DEFAULT_DOCUMENT_LAYOUT;
      return pushHistory(s, { ...s.edits, layout: { ...current, ...a.layout } });
    }
    case 'addTableRow': {
      const prevTables = s.edits.tableEdits ?? {};
      const cur = prevTables[a.tableId] ?? { addedRows: [], deletedRowIds: [] };
      const rowId = uid('r');
      const cells: Record<string, RichText> = {};
      for (let i = 0; i < a.colCount; i += 1) {
        cells[String(i)] = [{ kind: 'p', runs: [{ text: '' }] }];
      }
      return pushHistory(s, {
        ...s.edits,
        tableEdits: {
          ...prevTables,
          [a.tableId]: { ...cur, addedRows: [...cur.addedRows, { id: rowId, cells }] },
        },
      });
    }
    case 'deleteTableRow': {
      const prevTables = s.edits.tableEdits ?? {};
      const cur = prevTables[a.tableId] ?? { addedRows: [], deletedRowIds: [] };
      const isAdded = cur.addedRows.some((r) => r.id === a.rowKey);
      const nextTable = isAdded
        ? { ...cur, addedRows: cur.addedRows.filter((r) => r.id !== a.rowKey) }
        : {
            ...cur,
            deletedRowIds: cur.deletedRowIds.includes(a.rowKey)
              ? cur.deletedRowIds
              : [...cur.deletedRowIds, a.rowKey],
          };
      return pushHistory(s, { ...s.edits, tableEdits: { ...prevTables, [a.tableId]: nextTable } });
    }
    case 'clearTableEdits': {
      const prevTables = { ...(s.edits.tableEdits ?? {}) };
      delete prevTables[a.tableId];
      return pushHistory(s, { ...s.edits, tableEdits: prevTables });
    }
    case 'addCustomBlock': {
      const prev = s.edits.customBlocks ?? {};
      const list = prev[a.sectionId] ?? [];
      const block: CustomDocumentBlock = { id: uid('blk'), type: a.blockType, content: a.content };
      return pushHistory(s, {
        ...s.edits,
        customBlocks: { ...prev, [a.sectionId]: [...list, block] },
      });
    }
    case 'moveCustomBlock': {
      const prev = s.edits.customBlocks ?? {};
      const list = [...(prev[a.sectionId] ?? [])];
      const idx = list.findIndex((b) => b.id === a.blockId);
      const target = idx + a.dir;
      if (idx === -1 || target < 0 || target >= list.length) return s;
      const [item] = list.splice(idx, 1);
      if (item) list.splice(target, 0, item);
      return pushHistory(s, { ...s.edits, customBlocks: { ...prev, [a.sectionId]: list } });
    }
    case 'deleteCustomBlock': {
      const prev = s.edits.customBlocks ?? {};
      const list = (prev[a.sectionId] ?? []).filter((b) => b.id !== a.blockId);
      const next = { ...prev, [a.sectionId]: list };
      if (list.length === 0) delete next[a.sectionId];
      return pushHistory(s, { ...s.edits, customBlocks: next });
    }
    case 'hydrate':
      return { edits: a.edits, past: [], future: [] };
    case 'undo': {
      const prev = s.past.at(-1);
      if (!prev) return s;
      return {
        edits: prev,
        past: s.past.slice(0, -1),
        future: [s.edits, ...s.future],
      };
    }
    case 'redo': {
      const next = s.future[0];
      if (!next) return s;
      return {
        edits: next,
        past: [...s.past, s.edits],
        future: s.future.slice(1),
      };
    }
    case 'reset':
      return INITIAL_EDITS_STATE;
  }
}

/**
 * The edits of one document and their undo history. `storageKey` (see `documentDraftKey`)
 * names where the draft is kept; while it is null (the user is not known yet) edits stay in
 * memory, and once it is known they are kept there unless a stored draft takes their place.
 * A change from one key to another is a different document: its own draft, or nothing.
 */
export function useDocumentEdits(storageKey: string | null): {
  state: EditsState;
  dispatch: Dispatch<EditsAction>;
} {
  const [state, dispatch] = useReducer(editsReducer, storageKey, (key) => ({
    edits: loadStoredEdits(key) ?? EMPTY_EDITS,
    past: [],
    future: [],
  }));
  const prevKey = useRef(storageKey);

  useEffect(() => {
    if (prevKey.current !== storageKey) {
      const wasUnknown = prevKey.current === null;
      prevKey.current = storageKey;
      const stored = loadStoredEdits(storageKey);
      if (stored || !wasUnknown) {
        // The edits on screen belong to the previous key: replace them, save on the next run.
        dispatch({ type: 'hydrate', edits: stored ?? EMPTY_EDITS });
        return;
      }
    }
    saveStoredEdits(storageKey, state.edits);
  }, [storageKey, state.edits]);

  return { state, dispatch };
}
