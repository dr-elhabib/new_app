/**
 * Pre-orientation load check (spec §9): many advisers generating and overriding at once.
 *
 * It runs against an API that is already up, on a Postgres stack seeded for the purpose, and
 * never seeds or changes anything else: each adviser in ADVISERS_FILE must already have students,
 * wishes, profiles and settings so that «توليد» is not blocked. Do not point it at a shared
 * development database.
 *
 *   API_URL=http://localhost:4000/api ADVISERS_FILE=advisers.json CONCURRENCY=100 \
 *     pnpm --filter @oriachad/api exec tsx scripts/load-test-pre-orientation.ts
 *
 * ADVISERS_FILE is a JSON array of { "email": "...", "password": "..." }.
 * Passes when p95(generate) ≤ 1000 ms, p95(override) ≤ 150 ms and no response is a 5xx.
 */
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import type { PreOrientationOverridesResponse, PreOrientationWorkspaceResponse } from '@oriachad/shared';

interface Credentials {
  email: string;
  password: string;
}

interface Sample {
  generateMs: number | null;
  overrideMs: number | null;
  serverErrors: number;
  failure: string | null;
}

const API_URL = (process.env.API_URL ?? 'http://localhost:4000/api').replace(/\/$/, '');
const CONCURRENCY = Number(process.env.CONCURRENCY ?? 100);
const LIMITS = { generateP95Ms: 1000, overrideP95Ms: 150 };

function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]!;
}

async function call(cookie: string, method: string, path: string, body?: unknown) {
  const started = performance.now();
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: { 'content-type': 'application/json', 'x-oriachad': '1', cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const ms = performance.now() - started;
  const text = await res.text();
  return { status: res.status, ms, json: text ? (JSON.parse(text) as unknown) : null };
}

async function login(c: Credentials): Promise<string> {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-oriachad': '1' },
    body: JSON.stringify(c),
  });
  if (res.status !== 200) throw new Error(`login ${c.email}: ${res.status}`);
  return res.headers
    .getSetCookie()
    .map((v) => v.split(';')[0])
    .join('; ');
}

/** One adviser: generate ف1 (forced, so it really computes), then one STATUS override on the first student. */
async function runAdviser(c: Credentials): Promise<Sample> {
  const sample: Sample = { generateMs: null, overrideMs: null, serverErrors: 0, failure: null };
  try {
    const cookie = await login(c);
    const gen = await call(cookie, 'POST', '/orientation/pre/generate', { station: 'T1', force: true });
    if (gen.status >= 500) sample.serverErrors += 1;
    if (gen.status !== 200) throw new Error(`generate: ${gen.status}`);
    sample.generateMs = gen.ms;
    const ws = gen.json as PreOrientationWorkspaceResponse;
    const first = ws.draft?.result.students[0];
    if (!ws.draft || !first) throw new Error('generate returned no draft or no student');
    const ov = await call(cookie, 'PUT', '/orientation/pre/overrides', {
      station: 'T1',
      studentId: first.studentId,
      phase: 'STATUS',
      optionId: null,
      reasonAr: 'اختبار الحمل',
      version: ws.draft.version,
    });
    if (ov.status >= 500) sample.serverErrors += 1;
    if (ov.status !== 200) throw new Error(`override: ${ov.status}`);
    sample.overrideMs = ov.ms;
    // Leave the draft as it was: remove the override again (not timed).
    const saved = ov.json as PreOrientationOverridesResponse;
    const created = saved.overrides.find((o) => o.studentId === first.studentId && o.phase === 'STATUS');
    if (created?.id !== undefined) {
      await call(cookie, 'DELETE', `/orientation/pre/overrides/${created.id}?version=${saved.draftVersion}`);
    }
  } catch (err) {
    sample.failure = err instanceof Error ? err.message : String(err);
  }
  return sample;
}

async function main(): Promise<void> {
  const file = process.env.ADVISERS_FILE;
  if (!file) throw new Error('ADVISERS_FILE is required (JSON array of { email, password }).');
  const advisers = JSON.parse(readFileSync(file, 'utf8')) as Credentials[];
  const samples: Sample[] = [];
  let next = 0;
  const worker = async () => {
    while (next < advisers.length) {
      const c = advisers[next++]!;
      samples.push(await runAdviser(c));
    }
  };
  const started = performance.now();
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, advisers.length) }, worker));
  const elapsed = performance.now() - started;

  const gen = samples.flatMap((s) => (s.generateMs === null ? [] : [s.generateMs]));
  const ovr = samples.flatMap((s) => (s.overrideMs === null ? [] : [s.overrideMs]));
  const serverErrors = samples.reduce((n, s) => n + s.serverErrors, 0);
  const failures = samples.filter((s) => s.failure);
  const p95Generate = percentile(gen, 95);
  const p95Override = percentile(ovr, 95);

  console.log(`advisers: ${advisers.length}, concurrency: ${CONCURRENCY}, wall: ${Math.round(elapsed)} ms`);
  console.log(`generate: n=${gen.length} p50=${percentile(gen, 50)?.toFixed(0)} ms p95=${p95Generate?.toFixed(0)} ms`);
  console.log(`override: n=${ovr.length} p50=${percentile(ovr, 50)?.toFixed(0)} ms p95=${p95Override?.toFixed(0)} ms`);
  console.log(`5xx: ${serverErrors}, failed advisers: ${failures.length}`);
  for (const f of failures.slice(0, 10)) console.log(`  - ${f.failure}`);

  const pass =
    serverErrors === 0 &&
    failures.length === 0 &&
    p95Generate !== null &&
    p95Generate <= LIMITS.generateP95Ms &&
    p95Override !== null &&
    p95Override <= LIMITS.overrideP95Ms;
  console.log(pass ? 'PASS' : 'FAIL');
  process.exitCode = pass ? 0 : 1;
}

void main();
