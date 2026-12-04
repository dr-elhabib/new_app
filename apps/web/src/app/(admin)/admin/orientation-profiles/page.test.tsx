import type { AdminOrientationOptionView, StreamProfileView, SubjectRow } from '@oriachad/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchSubjects } from '@/lib/curriculum-data';
import { orientationAdminService } from '@/services/orientation-admin.service';
import AdminOrientationProfilesPage from './page';

vi.mock('@/services/orientation-admin.service', () => ({
  orientationAdminService: {
    listOptions: vi.fn(),
    upsertProfile: vi.fn(),
    copyFrom: vi.fn(),
  },
}));

vi.mock('@/lib/curriculum-data', () => ({
  fetchSubjects: vi.fn(),
}));

const MOCK_SUBJECTS: SubjectRow[] = [
  { code: 'MATH', nameAr: 'الرياضيات', schoolTypes: ['MIDDLE', 'SECONDARY'] },
  { code: 'PHY', nameAr: 'العلوم الفيزيائية', schoolTypes: ['MIDDLE', 'SECONDARY'] },
  { code: 'TECH', nameAr: 'التكنولوجيا', schoolTypes: ['SECONDARY'] },
  { code: 'AR', nameAr: 'اللغة العربية', schoolTypes: ['MIDDLE', 'SECONDARY'] },
];

const MOCK_OPTIONS: AdminOrientationOptionView[] = [
  {
    id: 1,
    levelCode: '4AM',
    sourceStreamCode: null,
    type: 'STREAM',
    targetStreamId: 1,
    targetSpecialtyId: null,
    nameAr: 'جذع مشترك علوم وتكنولوجيا',
    orderIndex: 1,
    targetStreamCode: 'ST',
    targetStreamNameAr: 'جذع مشترك علوم وتكنولوجيا',
    targetSpecialtyCode: null,
    targetSpecialtyNameAr: null,
    profile: null,
  },
  {
    id: 2,
    levelCode: '1AS',
    sourceStreamCode: 'ST',
    type: 'STREAM',
    targetStreamId: 5,
    targetSpecialtyId: 1,
    nameAr: 'هندسة مدنية — تابعة لشعبة الهندسة',
    orderIndex: 1,
    targetStreamCode: 'TM',
    targetStreamNameAr: 'الهندسة',
    targetSpecialtyCode: 'ENG_CIV',
    targetSpecialtyNameAr: 'هندسة مدنية',
    profile: {
      optionId: 2,
      defaultThreshold: 12,
      subjects: [
        { subjectCode: 'TECH', subjectNameAr: 'التكنولوجيا', coefficient: 4 },
        { subjectCode: 'MATH', subjectNameAr: 'الرياضيات', coefficient: 4 },
      ],
      updatedAt: '2026-12-04T10:00:00.000Z',
    },
  },
  {
    id: 3,
    levelCode: '1AS',
    sourceStreamCode: 'ST',
    type: 'STREAM',
    targetStreamId: 5,
    targetSpecialtyId: 2,
    nameAr: 'هندسة كهربائية — تابعة لشعبة الهندسة',
    orderIndex: 2,
    targetStreamCode: 'TM',
    targetStreamNameAr: 'الهندسة',
    targetSpecialtyCode: 'ENG_ELEC',
    targetSpecialtyNameAr: 'هندسة كهربائية',
    profile: null,
  },
  {
    id: 4,
    levelCode: '4AM',
    sourceStreamCode: null,
    type: 'VOCATIONAL_TRAINING',
    targetStreamId: null,
    targetSpecialtyId: null,
    nameAr: 'التكوين المهني',
    orderIndex: 99,
    targetStreamCode: null,
    targetStreamNameAr: null,
    targetSpecialtyCode: null,
    targetSpecialtyNameAr: null,
    profile: null,
  },
];

describe('AdminOrientationProfilesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchSubjects).mockResolvedValue(MOCK_SUBJECTS);
  });

  it('groups STREAM options by (levelCode, sourceStreamCode) and hides vocational editors', async () => {
    vi.mocked(orientationAdminService.listOptions).mockResolvedValue(MOCK_OPTIONS);

    render(<AdminOrientationProfilesPage />);

    expect(
      await screen.findByRole('heading', { name: 'السنة الرابعة متوسط (4AM)' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /الأولى ثانوي — جذع مشترك علوم وتكنولوجيا/ }),
    ).toBeInTheDocument();
    expect(screen.getByText('هندسة مدنية — تابعة لشعبة الهندسة')).toBeInTheDocument();
    expect(screen.getByText('خيارات مهنية بدون ملمح: 1')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'التكوين المهني' })).not.toBeInTheDocument();
  });

  it('edits threshold and subjects inline and calls upsertProfile', async () => {
    vi.mocked(orientationAdminService.listOptions).mockResolvedValue([MOCK_OPTIONS[0]!]);
    const savedProfile: StreamProfileView = {
      optionId: 1,
      defaultThreshold: 11.5,
      subjects: [{ subjectCode: 'MATH', subjectNameAr: 'الرياضيات', coefficient: 4 }],
      updatedAt: '2026-12-04T12:00:00.000Z',
    };
    vi.mocked(orientationAdminService.upsertProfile).mockResolvedValue(savedProfile);

    render(<AdminOrientationProfilesPage />);

    const thresholdInput = await screen.findByLabelText('عتبة القبول الافتراضية (/20)');
    fireEvent.change(thresholdInput, { target: { value: '11.5' } });
    fireEvent.click(screen.getByRole('button', { name: 'إضافة مادة' }));

    const coefInput = screen.getByLabelText('معامل المادة 1');
    fireEvent.change(coefInput, { target: { value: '4' } });

    fireEvent.click(screen.getByRole('button', { name: 'حفظ الملمح' }));

    await waitFor(() =>
      expect(orientationAdminService.upsertProfile).toHaveBeenCalledWith(1, {
        defaultThreshold: 11.5,
        subjects: [{ subjectCode: 'MATH', coefficient: 4 }],
      }),
    );
    expect(await screen.findByText('تم حفظ الملمح بنجاح.')).toBeInTheDocument();
  });

  it('copies profile from a sibling specialty', async () => {
    vi.mocked(orientationAdminService.listOptions).mockResolvedValue([
      MOCK_OPTIONS[1]!,
      MOCK_OPTIONS[2]!,
    ]);
    const copiedProfile: StreamProfileView = {
      optionId: 3,
      defaultThreshold: 12,
      subjects: [
        { subjectCode: 'TECH', subjectNameAr: 'التكنولوجيا', coefficient: 4 },
        { subjectCode: 'MATH', subjectNameAr: 'الرياضيات', coefficient: 4 },
      ],
      updatedAt: '2026-12-04T12:05:00.000Z',
    };
    vi.mocked(orientationAdminService.copyFrom).mockResolvedValue(copiedProfile);

    render(<AdminOrientationProfilesPage />);

    const copySelect = await screen.findByLabelText(
      'نسخ من تخصص شقيق لـ هندسة كهربائية — تابعة لشعبة الهندسة',
    );
    fireEvent.change(copySelect, { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'نسخ من تخصص شقيق' }));

    await waitFor(() => expect(orientationAdminService.copyFrom).toHaveBeenCalledWith(3, 2));
    expect(await screen.findByText('تم حفظ الملمح بنجاح.')).toBeInTheDocument();
  });
});
