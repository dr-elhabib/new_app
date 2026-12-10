import {
  ErrorCode,
  buildGroupRequest,
  buildOrganizationMinutes,
  calculateOrganization,
  organizationFixtureMiddle,
} from '@oriachad/shared';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { OwnerScope } from '../../access/scope';
import { expectPrinted, renderPdfText } from '../../../test/support/typst-pdf-text';
import { TypstRenderer } from '../../typst/typst-renderer';
import { OrganizationDocumentsService } from './organization-documents.service';

const scope: OwnerScope = { adviserId: 10, yearId: 2026, readOnly: false };

describe('OrganizationDocumentsService & Typst templates', () => {
  let renderer: TypstRenderer;

  beforeAll(() => {
    renderer = new TypstRenderer();
  });

  afterAll(async () => {
    await renderer.onModuleDestroy();
  });

  it('minutes template prints title, level row and proposed new groups', async () => {
    const res = calculateOrganization(organizationFixtureMiddle());
    const minutes = buildOrganizationMinutes(res, {
      wilayaAr: 'الجزائر',
      establishmentNameAr: 'متوسطة الأمل',
      nextSchoolYearLabel: '2027/2028',
      station: 'T1',
      savedAt: '2026-12-09T20:00:00Z',
      adviserNameAr: 'أحمد بن علي',
    });

    const text = await renderPdfText(renderer, 'organization-minutes.typ', { data: { minutes } });
    expectPrinted(text, 'محضر إجراء عملية التنظيم التربوي');
    expectPrinted(text, 'الأولى متوسط');
    expectPrinted(text, '1');
  });

  it('group-request template prints wilaya, subject, 1AM row with 1, and both signatures', async () => {
    const res = calculateOrganization(organizationFixtureMiddle());
    const request = buildGroupRequest(res, {
      wilayaAr: 'وهران',
      establishmentNameAr: 'متوسطة النور',
      nextSchoolYearLabel: '2027/2028',
      station: 'T1',
      savedAt: '2026-12-09T20:00:00Z',
      adviserNameAr: 'أحمد بن علي',
    });

    const text = await renderPdfText(renderer, 'organization-group-request.typ', {
      data: { request },
    });
    expectPrinted(text, 'مديرية التربية لولاية وهران');
    expectPrinted(text, 'طلب فتح أفواج تربوية إضافية');
    expectPrinted(text, 'الأولى متوسط');
    expectPrinted(text, '1');
    expectPrinted(text, 'مستشار التوجيه');
    expectPrinted(text, 'مدير المؤسسة');
  });

  it('service throws CONFLICT when never saved, and NOT_FOUND when nothing is kept', async () => {
    const repo = {
      executor: {},
      loadSnapshot: vi.fn().mockResolvedValue(null),
      findEstablishmentMeta: vi.fn().mockResolvedValue({
        wilayaAr: 'الجزائر',
        establishmentNameAr: 'متوسطة الأمل',
        adviserNameAr: 'أحمد',
        nextSchoolYearLabel: '2027/2028',
      }),
    };
    const svc = new OrganizationDocumentsService(repo as never);

    await expect(svc.getMinutesData(scope, 'T1')).rejects.toMatchObject({
      code: ErrorCode.CONFLICT,
    });
    await expect(svc.getGroupRequestData(scope, 'T1')).rejects.toMatchObject({
      code: ErrorCode.CONFLICT,
    });

    const input = organizationFixtureMiddle();
    input.overrides = [
      {
        kind: 'GROUP_REQUEST',
        station: 'T1',
        rowKey: '1AM||',
        decision: 'REJECTED',
        value: null,
        reasonAr: 'رفض',
      },
    ];
    const rejectedRes = calculateOrganization(input);
    repo.loadSnapshot.mockResolvedValue({
      savedAt: new Date('2026-12-09T20:00:00Z'),
      inputsVersion: null,
      payload: { result: rejectedRes, resolved: [], settings: input.settings },
    });

    await expect(svc.getGroupRequestData(scope, 'T1')).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });
});
