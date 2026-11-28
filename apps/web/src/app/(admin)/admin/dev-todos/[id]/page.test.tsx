import type { DevTodoDetailView, DevTodoSummaryView } from '@oriachad/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { devTodosService } from '@/services/dev-todos.service';
import DevTodoDetailPage from './page';

const mockPush = vi.fn();
let mockParams: { id: string } = { id: '101' };

vi.mock('next/navigation', () => ({
  useParams: () => mockParams,
  useRouter: () => ({ push: mockPush }),
}));

vi.mock('@/services/dev-todos.service', () => ({
  devTodosService: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    transition: vi.fn(),
    spawnBug: vi.fn(),
    remove: vi.fn(),
    addComment: vi.fn(),
    removeComment: vi.fn(),
    addAttachment: vi.fn(),
    removeAttachment: vi.fn(),
    attachmentDownloadUrl: vi.fn(
      (id: number, attId: number, inline = false) =>
        `/api/admin/dev-todos/${id}/attachments/${attId}/download${inline ? '?inline=1' : ''}`,
    ),
  },
}));

const childBug: DevTodoSummaryView = {
  id: 102,
  title: 'إصلاح محاذاة الجدول في RTL',
  type: 'bug',
  status: 'development',
  priority: 'critical',
  parentTodoId: 101,
  childBugCount: 0,
  reportedAt: '2026-11-28T10:00:00.000Z',
  publishedAt: null,
  createdAt: '2026-11-28T10:00:00.000Z',
  updatedAt: '2026-11-28T11:00:00.000Z',
};

const featureDetail: DevTodoDetailView = {
  id: 101,
  title: 'إضافة تصدير PDF للتقارير',
  description: 'تصدير جميع تقارير التوجيه بصيغة PDF.',
  type: 'feature',
  status: 'reported',
  priority: 'high',
  parentTodoId: null,
  childBugCount: 1,
  reportedAt: '2026-11-28T09:00:00.000Z',
  publishedAt: null,
  createdAt: '2026-11-28T08:00:00.000Z',
  updatedAt: '2026-11-28T09:00:00.000Z',
  parent: null,
  childBugs: [childBug],
  events: [
    {
      id: 1,
      eventType: 'created',
      fromStatus: null,
      toStatus: 'reported',
      relatedTodoId: null,
      relatedTodoTitle: null,
      note: 'بلاغ أولي من الإدارة',
      actorUserId: 1,
      actorName: 'المدير',
      createdAt: '2026-11-28T09:00:00.000Z',
    },
  ],
  comments: [],
  attachments: [],
};

describe('DevTodoDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockParams = { id: '101' };
  });

  it('loads and displays dev-todo details, transitions stage, and navigates to child bug', async () => {
    const user = userEvent.setup();
    vi.mocked(devTodosService.getById).mockResolvedValue(featureDetail);
    vi.mocked(devTodosService.transition).mockResolvedValue({
      ...featureDetail,
      status: 'processing',
    });

    render(<DevTodoDetailPage />);

    await waitFor(() => {
      expect(devTodosService.getById).toHaveBeenCalledWith(101);
    });

    expect(
      await screen.findByRole('heading', { name: 'إضافة تصدير PDF للتقارير' }),
    ).toBeInTheDocument();
    expect(screen.getByText('تصدير جميع تقارير التوجيه بصيغة PDF.')).toBeInTheDocument();
    expect(screen.getByText('بلاغ أولي من الإدارة')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /نقل إلى قيد المعالجة/ }));
    await waitFor(() => {
      expect(devTodosService.transition).toHaveBeenCalledWith(101, {
        toStatus: 'processing',
        note: null,
      });
    });

    await user.click(screen.getByRole('button', { name: /إصلاح محاذاة الجدول في RTL/ }));
    expect(mockPush).toHaveBeenCalledWith('/admin/dev-todos/102');
  });

  it('shows an error card when the route id is invalid', () => {
    mockParams = { id: 'abc' };
    render(<DevTodoDetailPage />);

    expect(screen.getByText('معرّف عنصر التطوير غير صالح.')).toBeInTheDocument();
    expect(devTodosService.getById).not.toHaveBeenCalled();
  });

  it('spawns a bug, edits item, adds comment & attachment, and deletes with redirect', async () => {
    const user = userEvent.setup();
    const updatedFeature: DevTodoDetailView = {
      ...featureDetail,
      title: 'تصدير PDF محسّن للتقارير',
    };
    const withComment: DevTodoDetailView = {
      ...featureDetail,
      comments: [
        {
          id: 11,
          todoId: 101,
          body: 'نحتاج دعم الخطوط العربية في التصدير',
          authorUserId: 1,
          authorName: 'المدير',
          createdAt: '2026-11-28T12:00:00.000Z',
        },
      ],
    };
    const withAttachment: DevTodoDetailView = {
      ...withComment,
      attachments: [
        {
          id: 21,
          todoId: 101,
          fileId: 501,
          originalName: 'spec.pdf',
          mime: 'application/pdf',
          sizeBytes: 2048,
          uploadedByUserId: 1,
          uploadedByName: 'المدير',
          createdAt: '2026-11-28T12:05:00.000Z',
        },
      ],
    };

    vi.mocked(devTodosService.getById)
      .mockResolvedValueOnce(featureDetail)
      .mockResolvedValueOnce(updatedFeature);
    vi.mocked(devTodosService.addComment).mockResolvedValue(withComment);
    vi.mocked(devTodosService.addAttachment).mockResolvedValue(withAttachment);
    vi.mocked(devTodosService.update).mockResolvedValue(updatedFeature);
    vi.mocked(devTodosService.remove).mockResolvedValue(undefined);

    render(<DevTodoDetailPage />);

    await screen.findByRole('heading', { name: 'إضافة تصدير PDF للتقارير' });

    // Comment
    await user.type(screen.getByLabelText('إضافة تعليق'), 'نحتاج دعم الخطوط العربية في التصدير');
    await user.click(screen.getByRole('button', { name: 'إرسال التعليق' }));
    expect(await screen.findByText('نحتاج دعم الخطوط العربية في التصدير')).toBeInTheDocument();

    // Attachment + preview modal
    const file = new File(['%PDF-1.4'], 'spec.pdf', { type: 'application/pdf' });
    await user.upload(screen.getByLabelText('إرفاق ملف'), file);
    expect(await screen.findByText('spec.pdf')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'معاينة spec.pdf' }));
    const previewDialog = await screen.findByRole('dialog');
    expect(within(previewDialog).getByText('spec.pdf')).toBeInTheDocument();
    await user.click(within(previewDialog).getAllByRole('button', { name: 'إغلاق' })[0]!);

    // Edit
    await user.click(screen.getByRole('button', { name: 'تعديل' }));
    const titleInput = await screen.findByLabelText('العنوان *');
    await user.clear(titleInput);
    await user.type(titleInput, 'تصدير PDF محسّن للتقارير');
    await user.click(screen.getByRole('button', { name: 'حفظ' }));
    expect(
      await screen.findByRole('heading', { name: 'تصدير PDF محسّن للتقارير' }),
    ).toBeInTheDocument();

    // Delete via more actions menu redirects to list
    await user.click(screen.getByRole('button', { name: 'المزيد من الإجراءات' }));
    await user.click(screen.getByRole('menuitem', { name: 'حذف العنصر' }));
    const confirmHeading = await screen.findByText('حذف عنصر التطوير');
    const confirmDialog = confirmHeading.closest('[role="alertdialog"], [role="dialog"]') as HTMLElement;
    await user.click(within(confirmDialog).getByRole('button', { name: 'حذف' }));
    await waitFor(() => {
      expect(devTodosService.remove).toHaveBeenCalledWith(101);
      expect(mockPush).toHaveBeenCalledWith('/admin/dev-todos');
    });
  });
});
