import { useEffect, useReducer, useRef, type Dispatch } from 'react';
import type { ReportEdits, RichText } from '@oriachad/shared';

export interface EditsState {
  edits: ReportEdits;
  past: ReportEdits[];
  future: ReportEdits[];
}

export type EditsAction =
  | { type: 'apply'; id: string; value: RichText }
  | { type: 'restore'; id: string }
  | { type: 'restoreAll' }
  | { type: 'toggleSection'; id: string }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'reset' };

export const INITIAL_EDITS_STATE: EditsState = {
  edits: { overrides: {}, hidden: [] },
  past: [],
  future: [],
};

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

function pushHistory(state: EditsState, nextEdits: ReportEdits): EditsState {
  return {
    edits: nextEdits,
    past: [...state.past, state.edits],
    future: [],
  };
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
      if (!(a.id in s.edits.overrides)) return s;
      const overrides = { ...s.edits.overrides };
      delete overrides[a.id];
      return pushHistory(s, { ...s.edits, overrides });
    }
    case 'restoreAll': {
      if (Object.keys(s.edits.overrides).length === 0 && s.edits.hidden.length === 0) return s;
      return pushHistory(s, { overrides: {}, hidden: [] });
    }
    case 'toggleSection': {
      const hidden = s.edits.hidden.includes(a.id)
        ? s.edits.hidden.filter((id) => id !== a.id)
        : [...s.edits.hidden, a.id];
      return pushHistory(s, { ...s.edits, hidden });
    }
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

export function useReportEdits(resetKey: string): {
  state: EditsState;
  dispatch: Dispatch<EditsAction>;
} {
  const [state, dispatch] = useReducer(editsReducer, INITIAL_EDITS_STATE);
  const prevKey = useRef(resetKey);

  useEffect(() => {
    if (prevKey.current !== resetKey) {
      prevKey.current = resetKey;
      dispatch({ type: 'reset' });
    }
  }, [resetKey]);

  return { state, dispatch };
}
