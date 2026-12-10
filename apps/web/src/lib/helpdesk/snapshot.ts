import {
  applyCaptureLevel,
  type CaptureLevel,
  capSnapshotSize,
  type HelpdeskSnapshot,
  screenKeyFor,
} from '@oriachad/shared';
import { OfflineCasework } from '../offline-casework';
import { getSelectedYearId } from '../session';
import { getErrorLog } from './error-log';
import { getRequestLog } from './request-log';

export interface SnapshotUser {
  id: number;
  role: string;
  establishmentId: number | null;
  schoolType: string | null;
}

export async function buildSnapshot(
  user: SnapshotUser,
  level: CaptureLevel,
  appVersion: string | null,
): Promise<HelpdeskSnapshot> {
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  const search = typeof window !== 'undefined' ? window.location.search : '';
  const url = `${pathname}${search}`;

  let pendingCasework = 0;
  try {
    pendingCasework = await OfflineCasework.countAllUnsent();
  } catch {
    pendingCasework = 0;
  }

  const raw: HelpdeskSnapshot = {
    schemaVersion: 1,
    captureLevel: level,
    capturedAt: new Date().toISOString(),
    app: { version: appVersion },
    user: {
      id: user.id,
      role: user.role,
      establishmentId: user.establishmentId,
      schoolType: user.schoolType,
    },
    context: {
      url,
      route: pathname,
      helpScreenKey: screenKeyFor(pathname),
      selectedSchoolYearId: getSelectedYearId(),
      online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    },
    environment: {
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      language: typeof navigator !== 'undefined' ? navigator.language : 'ar',
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Algiers',
      viewport: {
        w: typeof window !== 'undefined' ? window.innerWidth : 0,
        h: typeof window !== 'undefined' ? window.innerHeight : 0,
        dpr: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      },
    },
    requests: getRequestLog(),
    errors: getErrorLog(),
    offline: { pendingCasework },
    truncated: false,
  };

  try {
    return capSnapshotSize(applyCaptureLevel(raw, level));
  } catch {
    // A recorded body that can't be serialised (cycle, BigInt) must not block the report:
    // send the context without the request/error logs instead.
    return applyCaptureLevel({ ...raw, requests: [], errors: [], truncated: true }, level);
  }
}
