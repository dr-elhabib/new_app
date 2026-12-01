import { useEffect, useState } from 'react';
import {
  isOfficialReportKind,
  type JournalReport,
  type OfficialReportView,
  type PrintHeader,
} from '@oriachad/shared';
import { getSelectedYearId } from '@/lib/session';
import { journalService } from '@/services/journal.service';
import { profileService } from '@/services/profile.service';

export interface ReportData {
  header: PrintHeader;
  tally: JournalReport;
  /** Only the monthly / term / annual reports carry the official view. */
  official: OfficialReportView | null;
}

interface LoadState {
  data: ReportData | null;
  error: string | null;
}

function loadReport(kind: string, period: string | null): Promise<ReportData> {
  const yearId = getSelectedYearId();
  // One Promise.all: nothing waterfalls, and any rejection surfaces together.
  return Promise.all([
    isOfficialReportKind(kind) ? journalService.officialReport(kind, period) : null,
    journalService.report(kind, period),
    profileService.printHeader(yearId),
  ]).then(([officialView, tally, header]) => ({ official: officialView, tally, header }));
}

/** Loads everything a journal report needs; stale responses are dropped, failures become `error`. */
export function useReportLoad(kind: string, period: string | null): LoadState {
  const [state, setState] = useState<LoadState>({ data: null, error: null });

  useEffect(() => {
    let live = true;
    setState({ data: null, error: null });
    loadReport(kind, period).then(
      (data) => {
        if (live) setState({ data, error: null });
      },
      (e: unknown) => {
        if (live) setState({ data: null, error: e instanceof Error ? e.message : 'تعذّر إعداد التقرير.' });
      },
    );
    return () => {
      live = false;
    };
  }, [kind, period]);

  return state;
}
