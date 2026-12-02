import { createRequire } from 'node:module';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { Worker } from 'node:worker_threads';
import { Inject, Injectable, Logger, type OnModuleDestroy, Optional } from '@nestjs/common';
import {
  AppError,
  ErrorCode,
  richTextSchema,
  type DocumentSectionMeta,
  type DocumentTableMeta,
  type FieldBox,
  type FieldCapability,
  type RichText,
} from '@oriachad/shared';
import { z } from 'zod';

/** An image the server hands the compiler as a virtual file (never a path from a client). */
export interface PrintImage {
  bytes: Buffer;
  format: 'png' | 'jpg';
}

export interface CompileJob {
  /** Latest-wins scope: a queued job is dropped when a newer job with the same key arrives. */
  key: string;
  /** Template file name inside the templates directory, e.g. `official-report.typ`. */
  template: string;
  /** Serialized with JSON.stringify into `sys.inputs.data`; never logged. */
  data: unknown;
  pdf: boolean;
  /** The establishment logo the official header prints; a logo that fails to decode is left out. */
  logo?: PrintImage;
}

export interface CompileOutput {
  /** One standalone SVG per page, in pt (1 SVG unit = 1 pt, origin at the page's top-left). */
  pages: string[];
  fields: Array<Omit<FieldBox, 'rich'> & { rich: FieldCapability }>;
  pageSize: { w: number; h: number };
  defaults?: Record<string, RichText>;
  sections?: DocumentSectionMeta[];
  tables?: DocumentTableMeta[];
  pdf?: Buffer;
}

export interface TypstRendererOptions {
  templatesDir?: string;
  fontsDir?: string;
  timeoutMs?: number;
  /** Jobs that may wait behind the running one; a new job beyond it is RATE_LIMITED. */
  maxQueuedJobs?: number;
}

export const TYPST_RENDERER_OPTIONS = Symbol('TYPST_RENDERER_OPTIONS');

/** The job was still queued when a newer job with the same key replaced it. */
export class SupersededError extends Error {
  constructor() {
    super('compile job superseded by a newer job with the same key');
    this.name = 'SupersededError';
  }
}

/** `src/typst` under Vitest, `dist/typst` once built: the package root is two levels up. */
const PACKAGE_ROOT = path.resolve(__dirname, '../..');
const DEFAULT_TIMEOUT_MS = 5000;
const DEFAULT_MAX_QUEUED_JOBS = 32;

const fieldBoxSchema = z.object({
  id: z.string(),
  page: z.number(),
  x: z.number(),
  y: z.number(),
  w: z.number(),
  h: z.number(),
  rich: z.enum(['inline', 'block']),
}) satisfies z.ZodType<FieldBox>;

const defaultMetaSchema = z.object({ id: z.string(), value: richTextSchema });
const sectionMetaSchema = z.object({
  id: z.string(),
  label: z.string(),
  anchorFieldId: z.string().nullish().transform((v) => v ?? undefined),
});
const tableMetaSchema = z.object({ id: z.string(), label: z.string(), cols: z.number() });

const workerReplySchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('started'), id: z.number() }),
  z.object({
    type: z.literal('done'),
    id: z.number(),
    svg: z.string(),
    fields: z.array(fieldBoxSchema),
    defaults: z.array(defaultMetaSchema).optional(),
    sections: z.array(sectionMetaSchema).optional(),
    tables: z.array(tableMetaSchema).optional(),
    pdf: z.instanceof(Uint8Array).optional(),
  }),
  z.object({ type: z.literal('failed'), id: z.number() }),
]);
type DoneReply = Extract<z.infer<typeof workerReplySchema>, { type: 'done' }>;

type FailureReason = 'invalid data' | 'compile error' | 'timeout' | 'worker exited' | 'invalid output' | 'shutdown';

interface QueuedJob {
  job: CompileJob;
  resolve: (output: CompileOutput) => void;
  reject: (error: Error) => void;
}

interface RunningJob extends QueuedJob {
  id: number;
  startedAt: number;
  timer?: NodeJS.Timeout;
}

/**
 * Compiles Typst templates in one worker thread, one job at a time. Jobs run in arrival
 * order; a queued job is superseded (rejected with {@link SupersededError}) when a newer job
 * with the same key arrives, and the newer job takes its place in the queue. At most
 * `maxQueuedJobs` jobs wait; a job with a new key beyond that is rejected with `RATE_LIMITED`
 * (one that supersedes a queued job still takes its place). A compile that
 * exceeds the timeout fails with `RENDER_FAILED`; its worker is terminated and the next job
 * starts on a fresh one. Logs carry the template name, key and duration, never the data.
 */
@Injectable()
export class TypstRenderer implements OnModuleDestroy {
  private readonly logger = new Logger(TypstRenderer.name);
  private readonly templatesDir: string;
  private readonly fontsDir: string;
  private readonly timeoutMs: number;
  private readonly maxQueuedJobs: number;
  private readonly queue: QueuedJob[] = [];
  private running: RunningJob | null = null;
  private worker: Worker | null = null;
  private nextId = 1;
  private destroyed = false;

  constructor(@Optional() @Inject(TYPST_RENDERER_OPTIONS) options: TypstRendererOptions = {}) {
    this.templatesDir = options.templatesDir ?? path.join(PACKAGE_ROOT, 'src/typst/templates');
    this.fontsDir = options.fontsDir ?? path.join(PACKAGE_ROOT, 'assets/fonts');
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxQueuedJobs = options.maxQueuedJobs ?? DEFAULT_MAX_QUEUED_JOBS;
  }

  compile(job: CompileJob): Promise<CompileOutput> {
    if (this.destroyed) return Promise.reject(new AppError(ErrorCode.RENDER_FAILED));
    return new Promise<CompileOutput>((resolve, reject) => {
      const entry: QueuedJob = { job, resolve, reject };
      const superseded = this.queue.findIndex((queued) => queued.job.key === job.key);
      if (superseded === -1) {
        if (this.running && this.queue.length >= this.maxQueuedJobs) {
          this.logger.warn(`queue full (${this.queue.length} jobs): ${job.template} key=${job.key} rejected`);
          reject(new AppError(ErrorCode.RATE_LIMITED));
          return;
        }
        this.queue.push(entry);
      } else {
        this.queue[superseded]?.reject(new SupersededError());
        this.queue[superseded] = entry;
      }
      this.dispatch();
    });
  }

  async onModuleDestroy(): Promise<void> {
    this.destroyed = true;
    for (const queued of this.queue.splice(0)) queued.reject(new AppError(ErrorCode.RENDER_FAILED));
    if (this.running) this.fail(this.running, 'shutdown');
    const worker = this.worker;
    this.worker = null;
    await worker?.terminate();
  }

  private dispatch(): void {
    if (this.running || this.destroyed) return;
    const next = this.queue.shift();
    if (!next) return;
    const running: RunningJob = { ...next, id: this.nextId++, startedAt: performance.now() };
    this.running = running;
    const data = serialize(next.job.data);
    if (data === null) {
      this.fail(running, 'invalid data');
      return;
    }
    this.ensureWorker().postMessage({
      type: 'compile',
      id: running.id,
      template: next.job.template,
      data,
      pdf: next.job.pdf,
      ...(next.job.logo ? { logo: next.job.logo } : {}),
    });
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    const worker = startWorker({ templatesDir: this.templatesDir, fontsDir: this.fontsDir });
    worker.on('message', (message: unknown) => this.onMessage(worker, message));
    worker.on('error', () => this.onWorkerLost(worker));
    worker.on('exit', () => this.onWorkerLost(worker));
    this.worker = worker;
    return worker;
  }

  private onMessage(worker: Worker, message: unknown): void {
    const running = this.running;
    if (worker !== this.worker || !running) return;
    const reply = workerReplySchema.safeParse(message);
    if (!reply.success) {
      this.fail(running, 'invalid output');
      return;
    }
    if (reply.data.id !== running.id) return;
    switch (reply.data.type) {
      case 'started':
        running.timer = setTimeout(() => this.onTimeout(running), this.timeoutMs);
        return;
      case 'failed':
        this.fail(running, 'compile error');
        return;
      case 'done':
        this.succeed(running, reply.data);
        return;
    }
  }

  /** The worker crashed or exited on its own: the running job fails, the next starts fresh. */
  private onWorkerLost(worker: Worker): void {
    if (worker !== this.worker) return;
    this.worker = null;
    if (this.running) this.fail(this.running, 'worker exited');
  }

  private onTimeout(running: RunningJob): void {
    if (this.running !== running) return;
    const worker = this.worker;
    this.worker = null;
    // Takes effect once the native compile call returns; the next job gets a new worker.
    void worker?.terminate();
    this.fail(running, 'timeout');
  }

  private succeed(running: RunningJob, reply: DoneReply): void {
    let output: CompileOutput;
    try {
      const { pages, pageSize } = splitSvgPages(reply.svg);
      output = { pages, pageSize, fields: reply.fields };
      if (reply.defaults && reply.defaults.length > 0) {
        output.defaults = Object.fromEntries(reply.defaults.map((d) => [d.id, d.value]));
      }
      if (reply.sections && reply.sections.length > 0) output.sections = reply.sections;
      if (reply.tables && reply.tables.length > 0) output.tables = reply.tables;
      if (reply.pdf) output.pdf = Buffer.from(reply.pdf.buffer, reply.pdf.byteOffset, reply.pdf.byteLength);
    } catch {
      this.fail(running, 'invalid output');
      return;
    }
    const { template, key } = running.job;
    this.logger.debug(`compiled ${template} key=${key} in ${elapsedMs(running)} ms`);
    this.settle(running);
    running.resolve(output);
  }

  private fail(running: RunningJob, reason: FailureReason): void {
    const { template, key } = running.job;
    this.logger.warn(`${template} key=${key} failed (${reason}) after ${elapsedMs(running)} ms`);
    this.settle(running);
    running.reject(new AppError(ErrorCode.RENDER_FAILED));
  }

  /** Frees the slot and starts the next queued job. */
  private settle(running: RunningJob): void {
    clearTimeout(running.timer);
    if (this.running === running) this.running = null;
    this.dispatch();
  }
}

function serialize(data: unknown): string | null {
  try {
    const json: unknown = JSON.stringify(data);
    return typeof json === 'string' ? json : null;
  } catch {
    return null;
  }
}

function elapsedMs(running: RunningJob): string {
  return (performance.now() - running.startedAt).toFixed(0);
}

/**
 * Starts the worker next to this file. Built code (`dist/typst/*.js`) runs it directly. Under
 * Vitest this file is TypeScript source and Node cannot run the worker's `.ts` by itself, so a
 * small bootstrap registers tsx (a dev dependency, never reached from `dist`) before loading it.
 */
function startWorker(workerData: { templatesDir: string; fontsDir: string }): Worker {
  const extension = path.extname(__filename);
  const workerFile = path.join(__dirname, `typst.worker${extension}`);
  if (extension !== '.ts') return new Worker(workerFile, { workerData });
  const tsxLoader = createRequire(__filename).resolve('tsx/cjs');
  const bootstrap = `require(${JSON.stringify(tsxLoader)}); require(${JSON.stringify(workerFile)});`;
  return new Worker(bootstrap, { eval: true, workerData });
}

const PAGE_GROUP = /<g class="typst-page"[^>]*>/g;
const ROOT_TAG = /^<svg\b[^>]*>/;
const SVG_NAMESPACES =
  'xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:h5="http://www.w3.org/1999/xhtml"';

/**
 * Splits typst.ts' document SVG (shared styles and glyph defs, then one `typst-page` group per
 * page, stacked vertically) into one standalone SVG per page: each keeps the shared header and
 * its own group moved to the origin, with a viewBox of the page box. typst.ts writes page boxes
 * in whole points (A4 595.28 × 841.89 pt → 596 × 842); content and field boxes keep exact pt
 * coordinates from the same origin, so the page size reported is that page box.
 */
function splitSvgPages(svg: string): { pages: string[]; pageSize: { w: number; h: number } } {
  const root = ROOT_TAG.exec(svg);
  const groups = [...svg.matchAll(PAGE_GROUP)];
  const end = svg.lastIndexOf('</svg>');
  const first = groups[0];
  if (!root || !first || end === -1) throw new AppError(ErrorCode.RENDER_FAILED);

  const header = svg.slice(root[0].length, first.index);
  const pages = groups.map((group, i) => {
    const body = svg.slice(group.index + group[0].length, groups[i + 1]?.index ?? end);
    if (!isBalanced(body)) throw new AppError(ErrorCode.RENDER_FAILED);
    const { w, h } = pageBox(group[0]);
    const open = group[0].replace(/transform="[^"]*"/, 'transform="translate(0, 0)"');
    return `<svg class="typst-doc" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" ${SVG_NAMESPACES}>${header}${open}${body}</svg>`;
  });
  return { pages, pageSize: pageBox(first[0]) };
}

function pageBox(groupTag: string): { w: number; h: number } {
  const w = Number(/data-page-width="([\d.]+)"/.exec(groupTag)?.[1]);
  const h = Number(/data-page-height="([\d.]+)"/.exec(groupTag)?.[1]);
  if (!(w > 0 && h > 0)) throw new AppError(ErrorCode.RENDER_FAILED);
  return { w, h };
}

/** The page group's content closes exactly the group it opened: nothing else is in the slice. */
function isBalanced(body: string): boolean {
  const opened = body.match(/<g\b[^>]*[^/]>|<g>/g)?.length ?? 0;
  const closed = body.match(/<\/g>/g)?.length ?? 0;
  return closed === opened + 1;
}
