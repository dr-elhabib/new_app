/** An unhandled client error, as reported to `POST /client-errors`. */
export interface ClientErrorReport {
  message: string;
  stack?: string;
  route?: string;
}

export const telemetryService = {
  /**
   * Fire-and-forget error report from the global error boundary.
   *
   * Deliberately uses raw `fetch`, not `apiFetch`: an error boundary must never throw, refresh
   * the session, or redirect to sign-in — it only tries to report and moves on.
   */
  reportClientError: (report: ClientErrorReport): void => {
    fetch('/api/client-errors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-oriachad': '1' },
      body: JSON.stringify(report),
    }).catch(() => {
      // Reporting is best-effort; never surface a failure from here.
    });
  },
};
