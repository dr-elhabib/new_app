import { HELPDESK_LIMITS, type HelpdeskErrorEntry } from '@oriachad/shared';

const buffer: HelpdeskErrorEntry[] = [];
let installed = false;
let uninstallFn: (() => void) | null = null;

function pushError(entry: HelpdeskErrorEntry): void {
  buffer.push(entry);
  if (buffer.length > HELPDESK_LIMITS.errors) {
    buffer.shift();
  }
}

export function getErrorLog(): HelpdeskErrorEntry[] {
  return buffer.map((e) => ({ ...e }));
}

export function clearErrorLog(): void {
  buffer.length = 0;
}

function formatArg(arg: unknown): string {
  if (arg instanceof Error) return arg.message;
  if (typeof arg === 'string') return arg;
  try {
    return JSON.stringify(arg);
  } catch {
    return String(arg);
  }
}

export function installErrorLog(): () => void {
  if (installed && uninstallFn) return uninstallFn;
  if (typeof window === 'undefined') return () => {};

  const onError = (event: ErrorEvent) => {
    const err = event.error instanceof Error ? event.error : null;
    pushError({
      at: new Date().toISOString(),
      kind: 'uncaught',
      message: err?.message ?? event.message ?? 'Unknown error',
      stack: err?.stack ?? null,
    });
  };

  const onRejection = (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    const err = reason instanceof Error ? reason : null;
    pushError({
      at: new Date().toISOString(),
      kind: 'rejection',
      message: err?.message ?? formatArg(reason),
      stack: err?.stack ?? null,
    });
  };

  const originalConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    const firstErr = args.find((a): a is Error => a instanceof Error);
    pushError({
      at: new Date().toISOString(),
      kind: 'console',
      message: args.map(formatArg).join(' '),
      stack: firstErr?.stack ?? null,
    });
    originalConsoleError.apply(console, args);
  };

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  installed = true;

  uninstallFn = () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
    console.error = originalConsoleError;
    installed = false;
    uninstallFn = null;
  };

  return uninstallFn;
}
