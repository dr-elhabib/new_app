import path from 'node:path';
import { Logger } from '@nestjs/common';
import { AppError, ErrorCode, type RichText } from '@oriachad/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupersededError, TypstRenderer, type CompileJob, type CompileOutput } from './typst-renderer';

/**
 * The renderer against a real worker and the real compiler, on the `test/fixtures/typst/`
 * templates: `spike.typ` (which imports the production `oria.typ` through a symlink), plus
 * templates for the page split and the timeout.
 */

const FIXTURES_DIR = path.resolve(__dirname, '../../test/fixtures/typst');
const A4_SVG = { w: 596, h: 842 }; // the SVG page box is A4 (595.28 × 841.89 pt) rounded up
const SECRET = 'نص سري للتلميذ';

const plain = (text: string): RichText => [{ kind: 'p', runs: [{ text }] }];

function spikeData(text = 'نص') {
  return {
    paragraph: text,
    table: [1, 2, 3].map((row) => [1, 2, 3].map((col) => plain(`${text} ${row}.${col}`))),
    list: [{ kind: 'li', runs: [{ text }] }] satisfies RichText,
    syntax: plain(text),
  };
}

const spikeJob = (key: string, pdf = false): CompileJob => ({
  key,
  template: 'spike.typ',
  data: spikeData(),
  pdf,
});

async function expectRenderFailed(promise: Promise<CompileOutput>): Promise<void> {
  const error: unknown = await promise.then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(AppError);
  expect(error).toMatchObject({ code: ErrorCode.RENDER_FAILED });
}

const pageGroups = (page: string) => page.match(/<g class="typst-page"[^>]*>/g) ?? [];

describe('TypstRenderer', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    for (const level of ['debug', 'log', 'warn', 'error'] as const) {
      vi.spyOn(Logger.prototype, level).mockImplementation(() => undefined);
    }
  });

  describe('with the spike template', () => {
    let renderer: TypstRenderer;

    beforeAll(() => {
      renderer = new TypstRenderer({ templatesDir: FIXTURES_DIR });
    });

    afterAll(async () => {
      await renderer.onModuleDestroy();
    });

    it('compiles a template to one standalone SVG per page, field boxes and the page size', async () => {
      const output = await renderer.compile(spikeJob('adviser-1'));

      expect(output.pages).toHaveLength(1);
      const [page = ''] = output.pages;
      expect(page).toMatch(/^<svg [^>]*viewBox="0 0 596 842"/);
      expect(page.endsWith('</svg>')).toBe(true);
      expect(pageGroups(page)).toEqual([expect.stringContaining('transform="translate(0, 0)"')]);
      expect(output.pageSize).toEqual(A4_SVG);
      expect(output.pdf).toBeUndefined();

      const ids = output.fields.map((field) => field.id);
      expect(ids).toEqual(expect.arrayContaining(['t.r1.c1', 't.r3.c3', 'spike.list', 'spike.syntax']));
      expect(output.fields.find((field) => field.id === 'spike.list')).toMatchObject({ page: 1, rich: 'block' });
      expect(output.fields.find((field) => field.id === 't.r1.c1')).toMatchObject({ page: 1, rich: 'inline' });
    });

    it('returns the PDF bytes when asked', async () => {
      const output = await renderer.compile(spikeJob('adviser-1', true));

      expect(output.pdf?.subarray(0, 4).toString('latin1')).toBe('%PDF');
      expect(output.pages).toHaveLength(1);
    });

    it('latest-wins per key: queued jobs are superseded by a newer job with the same key', async () => {
      const results = await Promise.allSettled(
        [1, 2, 3, 4, 5].map((n) => renderer.compile({ ...spikeJob('adviser-1'), data: spikeData(`نص ${n}`) })),
      );

      expect(results.map((result) => result.status)).toEqual([
        'fulfilled',
        'rejected',
        'rejected',
        'rejected',
        'fulfilled',
      ]);
      for (const result of results.slice(1, 4)) {
        expect(result.status === 'rejected' && result.reason).toBeInstanceOf(SupersededError);
      }
    });

    it('runs jobs for different keys in FIFO order', async () => {
      const done: string[] = [];
      const keys = ['adviser-1', 'adviser-2', 'adviser-3', 'adviser-4'];

      await Promise.all(keys.map((key) => renderer.compile(spikeJob(key)).then(() => done.push(key))));

      expect(done).toEqual(keys);
    });

    it('rejects template names outside the templates directory with RENDER_FAILED', async () => {
      for (const template of ['../typst/spike.typ', 'missing.typ', 'oria']) {
        await expectRenderFailed(renderer.compile({ ...spikeJob('adviser-1'), template }));
      }
      await expect(renderer.compile(spikeJob('adviser-1'))).resolves.toBeDefined();
    });

    it('fails a compile error with RENDER_FAILED and logs the template and key, never the data', async () => {
      const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);

      await expectRenderFailed(
        renderer.compile({ key: 'adviser-9', template: 'spike.typ', data: { paragraph: SECRET }, pdf: false }),
      );

      const logged = JSON.stringify(warn.mock.calls);
      expect(logged).toContain('spike.typ');
      expect(logged).toContain('adviser-9');
      expect(logged).not.toContain(SECRET);
    });
  });

  describe('with a bounded queue', () => {
    let renderer: TypstRenderer;

    beforeAll(() => {
      renderer = new TypstRenderer({ templatesDir: FIXTURES_DIR, maxQueuedJobs: 2 });
    });

    afterAll(async () => {
      await renderer.onModuleDestroy();
    });

    it('rejects a new job with RATE_LIMITED while the queue is full; a superseding job still fits', async () => {
      const job = (key: string): CompileJob => ({ key, template: 'busy.typ', data: { n: 3 }, pdf: false });
      const running = renderer.compile(job('adviser-1'));
      const queuedA = renderer.compile(job('adviser-2'));
      const queuedB = renderer.compile(job('adviser-3'));
      const overflow = renderer.compile(job('adviser-4'));
      const replacesB = renderer.compile(job('adviser-3'));

      const error: unknown = await overflow.then(
        () => null,
        (reason: unknown) => reason,
      );
      expect(error).toBeInstanceOf(AppError);
      expect(error).toMatchObject({ code: ErrorCode.RATE_LIMITED });
      await expect(queuedB).rejects.toBeInstanceOf(SupersededError);
      await expect(Promise.all([running, queuedA, replacesB])).resolves.toHaveLength(3);
      await expect(renderer.compile(job('adviser-4'))).resolves.toBeDefined();
    });
  });

  describe('with test templates', () => {
    let renderer: TypstRenderer;

    beforeAll(() => {
      renderer = new TypstRenderer({ templatesDir: FIXTURES_DIR, timeoutMs: 50 });
    });

    afterAll(async () => {
      await renderer.onModuleDestroy();
    });

    it('splits a multi-page document into standalone page SVGs', async () => {
      const output = await renderer.compile({ key: 'adviser-1', template: 'two-pages.typ', data: {}, pdf: false });

      expect(output.pages).toHaveLength(2);
      for (const page of output.pages) {
        expect(page).toMatch(/^<svg [^>]*viewBox="0 0 596 842"/);
        expect(page).toContain('<defs class="glyph">');
        expect(pageGroups(page)).toEqual([expect.stringContaining('transform="translate(0, 0)"')]);
      }
      expect(output.pages[0]).not.toEqual(output.pages[1]);
    });

    it('timeout restarts the worker: the job fails with RENDER_FAILED and queued jobs continue', async () => {
      const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
      // n = 3000 takes seconds to compile; the renderer gives up after 50 ms.
      const busy = renderer.compile({ key: 'adviser-1', template: 'busy.typ', data: { n: 3000 }, pdf: false });
      const queued = renderer.compile({ key: 'adviser-2', template: 'busy.typ', data: { n: 3 }, pdf: false });

      await expectRenderFailed(busy);
      expect(JSON.stringify(warn.mock.calls)).toContain('busy.typ key=adviser-1 failed (timeout)');
      await expect(queued).resolves.toMatchObject({ pages: [expect.stringContaining('<svg')] });
      await expect(
        renderer.compile({ key: 'adviser-1', template: 'busy.typ', data: { n: 3 }, pdf: false }),
      ).resolves.toMatchObject({ pages: [expect.stringContaining('<svg')] });
    });
  });
});
