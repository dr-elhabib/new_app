import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import {
  type AuthPrincipal,
  CaptureLevel,
  ErrorCode,
  FileKind,
  type HelpdeskSnapshot,
  type StoredFile,
  UserRole,
} from '@oriachad/shared';
import type { AuditService } from '../common/audit.service';
import type { FilesService } from '../files/files.service';
import { HelpdeskFilesService } from './helpdesk-files.service';

const adviser: AuthPrincipal = {
  userId: 10,
  adviserId: 10,
  role: UserRole.ADVISER,
  status: 'ACTIVE',
  schoolType: 'SECONDARY',
  yearId: 1,
};
const admin: AuthPrincipal = {
  userId: 1,
  adviserId: 1,
  role: UserRole.ADMIN,
  status: 'ACTIVE',
  schoolType: null,
  yearId: null,
};

const storedMock: StoredFile = {
  id: 55,
  kind: FileKind.HELPDESK_SNAPSHOT,
  mime: 'application/json',
  sizeBytes: 120,
  sha256: 'abc',
  originalName: 'snapshot.json',
  createdAt: '2026-12-10T10:00:00.000Z',
};

function makeService() {
  const filesService = {
    save: vi.fn().mockResolvedValue(storedMock),
    openInternal: vi.fn().mockResolvedValue({
      meta: storedMock,
      stream: Readable.from(['{}']),
    }),
  } as unknown as FilesService;
  const audit = {
    record: vi.fn().mockResolvedValue(undefined),
  } as unknown as AuditService;
  return {
    service: new HelpdeskFilesService(filesService, audit),
    filesService,
    audit,
  };
}

describe('HelpdeskFilesService', () => {
  it('open rejects a file id outside the allowed set with NOT_FOUND', async () => {
    const { service, filesService } = makeService();
    await expect(service.open(adviser, 99, [55, 56], 10)).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
    expect(filesService.openInternal).not.toHaveBeenCalled();
  });

  it('admin open writes HELPDESK_FILE_ACCESSED audit', async () => {
    const { service, audit } = makeService();
    await service.open(admin, 55, [55], 10);
    expect(audit.record).toHaveBeenCalledWith(undefined, {
      actorUserId: 1,
      action: 'HELPDESK_FILE_ACCESSED',
      targetType: 'file',
      targetId: '55',
      meta: JSON.stringify({ reportOwnerUserId: 10 }),
    });
  });

  it('adviser open writes no audit', async () => {
    const { service, audit } = makeService();
    await service.open(adviser, 55, [55], 10);
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('saveSnapshot stores application/json named snapshot.json', async () => {
    const { service, filesService } = makeService();
    const snapshot: HelpdeskSnapshot = {
      schemaVersion: 1,
      captureLevel: CaptureLevel.FULL,
      capturedAt: '2026-12-10T10:00:00.000Z',
      app: { version: '0.4.0' },
      user: { id: 10, role: 'ADVISER', establishmentId: 1, schoolType: 'SECONDARY' },
      context: {
        url: '/',
        route: '/',
        helpScreenKey: 'home',
        selectedSchoolYearId: 1,
        online: true,
      },
      environment: {
        userAgent: 'UA',
        language: 'ar',
        timeZone: 'Africa/Algiers',
        viewport: { w: 1200, h: 800, dpr: 1 },
      },
      requests: [],
      errors: [],
      offline: { pendingCasework: 0 },
      truncated: false,
    };

    const res = await service.saveSnapshot(adviser, snapshot);
    expect(res).toEqual(storedMock);
    expect(filesService.save).toHaveBeenCalledWith(
      adviser,
      FileKind.HELPDESK_SNAPSHOT,
      expect.objectContaining({
        originalName: 'snapshot.json',
        buffer: expect.any(Buffer),
      }),
    );
    const call = vi.mocked(filesService.save).mock.calls[0]!;
    expect(JSON.parse(call[2].buffer.toString('utf8'))).toEqual(snapshot);
  });
});
