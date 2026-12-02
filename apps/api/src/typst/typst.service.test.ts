import { existsSync } from 'node:fs';
import path from 'node:path';
import { Logger } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { AppError, ErrorCode, type DocumentEdits, type PrintHeader } from '@oriachad/shared';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { followUpsPage, interview, interviewsPage } from '../../test/support/studio-fixtures';
import { samples } from '../../test/support/sample-files';
import type { OwnerScope } from '../access/scope';
import { FilesService } from '../files/files.service';
import { ProfileService } from '../profile/profile.service';
import { PrintLogoService } from './print-logo.service';
import { TypstRenderer, type CompileJob } from './typst-renderer';
import { DOCUMENT_TEMPLATES, TypstService } from './typst.service';

/**
 * The generic studio render service against the real renderer and compiler, with the adviser's
 * profile and files faked: what reaches the compiler, and which templates may be asked for.
 */

const SCOPE: OwnerScope = { adviserId: 7, yearId: 2, readOnly: false };
const EDITS: DocumentEdits = { overrides: {}, hidden: [] };
const TEMPLATES_DIR = path.join(__dirname, 'templates');

const SERVER_HEADER: PrintHeader = {
  wilaya: 'مديرية التربية لولاية الوادي',
  establishmentName: 'ثانوية الإدريسي',
  schoolYearLabel: '2026/2027',
  documentTitle: '',
  logoUrl: '/api/files/12',
  stampUrl: '/api/files/13',
  directorName: 'المدير الحقيقي',
};
const ADVISER_NAME = 'أ. كحلة محمد الحبيب';

const profile: Pick<ProfileService, 'getPrintHeader' | 'getAdviserName' | 'getLogoFileId'> = {
  getPrintHeader: vi.fn(async () => SERVER_HEADER),
  getAdviserName: vi.fn(async () => ADVISER_NAME),
  getLogoFileId: vi.fn(async (): Promise<number | null> => null),
};
const files: Pick<FilesService, 'readOwnedImage'> = {
  readOwnedImage: vi.fn(async () => null),
};

async function failure(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => null,
    (reason: unknown) => reason,
  );
}

describe('TypstService', () => {
  let moduleRef: TestingModule;
  let service: TypstService;
  let renderer: TypstRenderer;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      providers: [
        TypstService,
        TypstRenderer,
        PrintLogoService,
        { provide: ProfileService, useValue: profile },
        { provide: FilesService, useValue: files },
      ],
    }).compile();
    service = moduleRef.get(TypstService);
    renderer = moduleRef.get(TypstRenderer);
  });

  afterAll(async () => {
    await moduleRef.close();
  });

  beforeEach(() => {
    for (const level of ['debug', 'log', 'warn'] as const) {
      vi.spyOn(Logger.prototype, level).mockImplementation(() => undefined);
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** The compile jobs the service hands the renderer, still compiled for real. */
  function spyJobs(): CompileJob[] {
    const jobs: CompileJob[] = [];
    const compile = renderer.compile.bind(renderer);
    vi.spyOn(renderer, 'compile').mockImplementation((job) => {
      jobs.push(job);
      return compile(job);
    });
    return jobs;
  }

  describe('template allowlist', () => {
    it.each(['oria', 'doc-theme', 'spike', 'official-report', 'missing'])(
      'answers NOT_FOUND for %s without compiling',
      async (template) => {
        const jobs = spyJobs();

        const error = await failure(service.render(SCOPE, { template, data: {}, edits: EDITS }));

        expect(error).toBeInstanceOf(AppError);
        expect(error).toMatchObject({ code: ErrorCode.NOT_FOUND });
        expect(jobs).toEqual([]);
      },
    );

    it('lists only templates that exist', () => {
      expect(DOCUMENT_TEMPLATES.length).toBeGreaterThan(0);
      for (const template of DOCUMENT_TEMPLATES) {
        expect(existsSync(path.join(TEMPLATES_DIR, `${template}.typ`)), template).toBe(true);
      }
    });
  });

  it('never hands confidential notes to the compiler, however deep they sit', async () => {
    const jobs = spyJobs();
    const page = interviewsPage({
      items: [interview({ notes: 'ملاحظة', confidentialNotes: 'سر مهني لا يطبع' })],
    });

    await service.render(SCOPE, {
      template: 'interviews-report',
      data: { ...page, nested: [{ deeper: { confidentialNotes: 'سر آخر' } }] },
      edits: EDITS,
    });

    const sent = JSON.stringify(jobs[0]?.data);
    expect(sent).not.toContain('confidentialNotes');
    expect(sent).not.toContain('سر مهني لا يطبع');
    expect(sent).not.toContain('سر آخر');
    expect(sent).toContain('ملاحظة');
    expect(sent).toContain('deeper');
  });

  it('prints the server identity; the client may only set the document title', async () => {
    const jobs = spyJobs();

    await service.render(SCOPE, {
      template: 'follow-ups-report',
      data: {
        ...followUpsPage(),
        header: {
          wilaya: 'ولاية مزورة',
          establishmentName: 'مؤسسة مزورة',
          schoolYearLabel: '1999/2000',
          adviserName: 'مستشار مزور',
          directorName: 'مدير مزور',
          logoUrl: '/etc/passwd',
          stampUrl: '/etc/shadow',
          documentTitle: 'عنوان من المستخدم',
        },
      },
      edits: EDITS,
    });

    expect(jobs[0]?.data).toMatchObject({
      data: {
        header: { ...SERVER_HEADER, adviserName: ADVISER_NAME, documentTitle: 'عنوان من المستخدم' },
      },
    });
    expect(JSON.stringify(jobs[0]?.data)).not.toContain('مزور');
  });

  it('renders of different templates for one adviser do not supersede each other', async () => {
    const jobs = spyJobs();
    const templates = ['interviews-report', 'follow-ups-report', 'cards-index'];

    const results = await Promise.allSettled(
      templates.map((template) => service.render(SCOPE, { template, data: {}, edits: EDITS })),
    );

    expect(results.map((r) => r.status)).toEqual(['fulfilled', 'fulfilled', 'fulfilled']);
    expect(new Set(jobs.map((job) => job.key)).size).toBe(3);
    for (const [i, template] of templates.entries()) expect(jobs[i]?.key).toContain(template);
  });

  it("hands the compiler the adviser's own logo, read by owner and file id", async () => {
    const jobs = spyJobs();
    vi.spyOn(profile, 'getLogoFileId').mockResolvedValueOnce(12);
    const read = vi.spyOn(files, 'readOwnedImage').mockResolvedValueOnce({ bytes: samples.pngImage, mime: 'image/png' });

    await service.pdf(SCOPE, { template: 'cards-index', data: {}, edits: EDITS });

    expect(read).toHaveBeenCalledWith(SCOPE.adviserId, 12);
    expect(jobs[0]?.logo).toEqual({ bytes: samples.pngImage, format: 'png' });
  });

  it('measures the data in UTF-8 bytes: 2.2 MB of Arabic is rejected with VALIDATION', async () => {
    const jobs = spyJobs();

    const error = await failure(
      service.render(SCOPE, { template: 'cards-index', data: { padding: 'ع'.repeat(1_100_000) }, edits: EDITS }),
    );

    expect(error).toMatchObject({ code: ErrorCode.VALIDATION });
    expect(jobs).toEqual([]);
  });
});
