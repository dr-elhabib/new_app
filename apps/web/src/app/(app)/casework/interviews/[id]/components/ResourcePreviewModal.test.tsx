import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ResourcePreviewModal } from './ResourcePreviewModal';
import type { InterviewView } from '@oriachad/shared';

const mockInterview = {
  id: 101,
  number: 101,
  formattedNumber: '003',
  kind: 'INDIVIDUAL',
  scheduledAt: '2026-11-21T09:30:00Z',
  conductedAt: null,
  status: 'SCHEDULED',
  outcome: null,
  notes: null,
  confidentialNotes: null,
  nextStep: null,
  studentId: 42,
  student: {
    id: 42,
    fullName: 'أمين بن يحيى',
    normalizedName: 'amin ben yahia',
    classCode: '2AS-LP1',
  },
  tickedSupportKeys: [],
  diagnosisSnapshot: {
    id: 4,
    categoryAr: 'التحصيل الدراسي',
    titleAr: 'صعوبة في مادة الرياضيات',
    version: 1,
    supports: [],
    supportStudents: [],
    supportCounselors: [],
    requiredProcedures: [],
    directionSheds: [],
  },
} as unknown as InterviewView;

describe('ResourcePreviewModal Dynamic Content Generation', () => {
  it('generates sensory and medical content specifically for "فحص حدة البصر والسمع"', () => {
    render(
      <ResourcePreviewModal
        open={true}
        onOpenChange={vi.fn()}
        resource={{
          id: 1,
          nameAr: 'فحص حدة البصر والسمع',
          category: 'direction',
        }}
        interview={mockInterview}
      />,
    );

    expect(screen.getByText('توجيه حسي وطبي')).toBeInTheDocument();
    expect(screen.getByText('سلامة الحواس والاستيعاب')).toBeInTheDocument();
    expect(screen.getByText('تقرير وحدة الكشف والمتابعة (UAM)')).toBeInTheDocument();
    expect(
      screen.getByText(/فحص حدة البصر ومراجعة القدرة على قراءة السبورة والكتب/i),
    ).toBeInTheDocument();
  });

  it('generates speech therapy content specifically for "فحص الأرطفونيا (تقويم النطق)"', () => {
    render(
      <ResourcePreviewModal
        open={true}
        onOpenChange={vi.fn()}
        resource={{
          id: 2,
          nameAr: 'فحص الأرطفونيا (تقويم النطق)',
          category: 'direction',
        }}
        interview={mockInterview}
      />,
    );

    expect(screen.getByText('توجيه أرطفوني ولغوي')).toBeInTheDocument();
    expect(screen.getByText('تصحيح النطق والتواصل')).toBeInTheDocument();
    expect(screen.getByText('بطارية تقييم النطق واللغة')).toBeInTheDocument();
    expect(screen.getByText(/جلسة تقييم أرطفونية فردية/i)).toBeInTheDocument();
  });

  it('generates psychological documentation content for "تقرير المتابعة النفسية والتربوية"', () => {
    render(
      <ResourcePreviewModal
        open={true}
        onOpenChange={vi.fn()}
        resource={{
          id: 3,
          nameAr: 'تقرير المتابعة النفسية والتربوية',
          category: 'procedure',
          index: 3,
        }}
        interview={mockInterview}
      />,
    );

    expect(screen.getByText('إجراء توثيقي وتحليلي')).toBeInTheDocument();
    expect(screen.getByText('مستشار التوجيه والإرشاد')).toBeInTheDocument();
    expect(screen.getByText('ملف المتابعة الإرشادية')).toBeInTheDocument();
    expect(
      screen.getByText(/تفريغ نتائج الملاحظات الميدانية ومحاور الحوار/i),
    ).toBeInTheDocument();
  });

  it('cleans URL and generates pedagogical content for interactive tool "تعلمية المادة"', () => {
    render(
      <ResourcePreviewModal
        open={true}
        onOpenChange={vi.fn()}
        resource={{
          id: 4,
          nameAr: 'تعلمية المادة',
          url: 'http://localhost:3000/casework/interviews/34',
        }}
        interview={mockInterview}
      />,
    );

    // URL should be cleaned to orichad.app/casework/interviews/34 without duplicate protocol or localhost
    const urlElements = screen.getAllByText('orichad.app/casework/interviews/34');
    expect(urlElements.length).toBeGreaterThan(0);
    expect(screen.getByText('المحتوى البيداغوجي')).toBeInTheDocument();
    expect(screen.getByText('استيعاب المفاهيم الأساسية')).toBeInTheDocument();
    expect(
      screen.getByText('منصة بيداغوجية تفاعلية لتحليل المكتسبات المعرفية واستيعاب المفاهيم الأساسية للمادة'),
    ).toBeInTheDocument();
  });
});
