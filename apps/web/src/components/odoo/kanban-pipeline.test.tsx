import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { FollowUpRow } from '@oriachad/shared';
import { KanbanPipeline } from './KanbanPipeline';

const base = {
  number: 1,
  kind: 'INDIVIDUAL' as const,
  groupId: null,
  groupName: null,
  diagnosisId: null,
  diagnosisTitle: null,
  description: null,
  resourceUrl: null,
};

const mockRows: FollowUpRow[] = [
  {
    ...base,
    id: 1,
    number: 1,
    studentId: 10,
    studentName: 'أمين بن يحيى',
    titleAr: 'متابعة صعوبات في الرياضيات',
    status: 'OPEN',
    openedOn: '2024-10-01',
    closedOn: null,
    lastActivityOn: '2024-11-10',
    stale: false,
  },
  {
    ...base,
    id: 2,
    number: 2,
    studentId: 20,
    studentName: 'سارة مرابط',
    titleAr: 'تراجع المستوى والغياب المتكرر',
    status: 'OPEN',
    openedOn: '2024-09-15',
    closedOn: null,
    lastActivityOn: '2024-09-20',
    stale: true,
  },
  {
    ...base,
    id: 3,
    number: 3,
    studentId: 30,
    studentName: 'كريم بلحاج',
    titleAr: 'إعادة إدماج بعد انقطاع',
    status: 'RESOLVED',
    openedOn: '2024-09-01',
    closedOn: '2024-10-15',
    lastActivityOn: '2024-10-15',
    stale: false,
  },
];

describe('KanbanPipeline', () => {
  it('renders three columns: Active, Stale/Attention, and Closed/Resolved', () => {
    render(<KanbanPipeline items={mockRows} />);

    expect(screen.getByText('متابعات نشطة')).toBeInTheDocument();
    expect(screen.getByText('متوقفة / بحاجة تدخل')).toBeInTheDocument();
    expect(screen.getByText('مكتملة ومحالة')).toBeInTheDocument();

    // Cards in their respective columns
    expect(screen.getByText('متابعة صعوبات في الرياضيات')).toBeInTheDocument();
    expect(screen.getByText('تراجع المستوى والغياب المتكرر')).toBeInTheDocument();
    expect(screen.getByText('إعادة إدماج بعد انقطاع')).toBeInTheDocument();

    // Student names
    expect(screen.getByText('أمين بن يحيى')).toBeInTheDocument();
    expect(screen.getByText('سارة مرابط')).toBeInTheDocument();
    expect(screen.getByText('كريم بلحاج')).toBeInTheDocument();
  });

  it('renders empty columns correctly when no items match stage', () => {
    render(<KanbanPipeline items={[]} />);
    expect(screen.getAllByText('لا توجد حالات في هذه المرحلة')).toHaveLength(3);
  });
});
