'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Pencil, Plus, Printer } from 'lucide-react';
import type { GroupView } from '@oriachad/shared';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { studioUrl } from '@/lib/studio-url';
import { groupsService } from '@/services/groups.service';
import { GroupCreateModal } from '../components/GroupCreateModal';
import { GroupHeaderCard } from './components/GroupHeaderCard';
import { GroupAttendanceTable } from './components/GroupAttendanceTable';

export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [group, setGroup] = useState<GroupView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [editMembersOpen, setEditMembersOpen] = useState(false);
  const [removeStudentId, setRemoveStudentId] = useState<number | null>(null);
  const [newSessionConfirmOpen, setNewSessionConfirmOpen] = useState(false);

  const groupId = Number(id);

  const load = useCallback(() => {
    groupsService
      .getById(groupId)
      .then(setGroup)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'فشل التحميل.'));
  }, [groupId]);

  useEffect(load, [load]);

  const newSession = async () => {
    try {
      const iv = await groupsService.newSession(groupId);
      router.push(`/casework/interviews/${iv.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'تعذّر إنشاء المقابلة.');
    }
  };

  const handleRemoveMember = async () => {
    if (!group || removeStudentId === null) return;
    try {
      const g = await groupsService.setMembers(groupId, {
        studentIds: group.members.map((m) => m.studentId).filter((s) => s !== removeStudentId),
      });
      setGroup(g);
      setRemoveStudentId(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'تعذّر التعديل.');
    }
  };

  const handleArchive = async () => {
    try {
      await groupsService.archive(groupId);
      router.push('/casework/groups');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'تعذّرت أرشفة الفوج.');
    }
  };

  if (!group) {
    return (
      <p className="p-12 text-center text-sm text-muted-foreground">
        {error ?? 'جاري التحميل…'}
      </p>
    );
  }

  const studentToRemove = group.members.find((m) => m.studentId === removeStudentId);

  return (
    <div className="space-y-4">
      <h1 className="sr-only">{group.nameAr}</h1>

      <ControlPanel
        breadcrumbs={[
          { label: 'الإرشاد' },
          { label: 'أفواج الإرشاد', href: '/casework/groups' },
          { label: group.nameAr },
        ]}
        primaryAction={{
          label: 'مقابلة جديدة',
          icon: <Plus className="size-3.5" />,
          onClick: () => setNewSessionConfirmOpen(true),
        }}
        secondaryActions={
          <div className="flex items-center gap-2">
            <Link
              href={studioUrl(
                'group-detail',
                `/groups/${groupId}`,
                `بطاقة الفوج: ${group.nameAr}`,
                `/casework/groups/${groupId}`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 justify-center rounded-lg border border-input bg-background px-3 text-xs font-semibold hover:bg-muted transition-colors cursor-pointer print:hidden"
            >
              <Printer className="size-3.5 text-muted-foreground" />
              <span>طباعة</span>
            </Link>
            <button
              type="button"
              onClick={() => setEditMembersOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 justify-center rounded-lg border border-input bg-background px-3 text-xs font-semibold hover:bg-muted transition-colors cursor-pointer"
            >
              <Pencil className="size-3.5 text-muted-foreground" />
              <span>تعديل الأعضاء</span>
            </button>
            <button
              type="button"
              onClick={() => setArchiveConfirmOpen(true)}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-destructive/30 bg-destructive/5 px-3 text-xs font-semibold text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
            >
              أرشفة الفوج
            </button>
            <Link
              href="/casework/groups"
              className="inline-flex h-9 items-center justify-center rounded-lg border border-input bg-background px-3 text-xs font-semibold hover:bg-muted transition-colors"
            >
              العودة للأفواج
            </Link>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl text-sm border bg-destructive/10 border-destructive/20 text-destructive flex items-center justify-between"
        >
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-bold">
            ×
          </button>
        </div>
      )}

      <GroupHeaderCard group={group} />

      <GroupAttendanceTable
        group={group}
        onNewSession={() => setNewSessionConfirmOpen(true)}
        onEditMembers={() => setEditMembersOpen(true)}
        onRemoveMember={(studentId) => setRemoveStudentId(studentId)}
      />

      <OdooConfirmDialog
        open={archiveConfirmOpen}
        onOpenChange={setArchiveConfirmOpen}
        variant="danger"
        title="أرشفة هذا الفوج"
        description="هل أنت متأكد من رغبتك في أرشفة هذا الفوج؟ لن يظهر في القوائم النشطة بعد الآن."
        confirmLabel="تأكيد الأرشفة"
        onConfirm={handleArchive}
      />

      <OdooConfirmDialog
        open={removeStudentId !== null}
        onOpenChange={(open) => !open && setRemoveStudentId(null)}
        variant="warning"
        title="إخراج التلميذ من الفوج"
        description={`هل أنت متأكد من رغبتك في إخراج التلميذ «${studentToRemove?.fullName ?? ''}» من هذا الفوج؟`}
        confirmLabel="إخراج التلميذ"
        onConfirm={handleRemoveMember}
      />

      <GroupCreateModal
        open={editMembersOpen}
        onClose={() => setEditMembersOpen(false)}
        group={group}
        onSuccess={(updated) => setGroup(updated)}
        onError={(msg) => setError(msg)}
      />

      <OdooConfirmDialog
        open={newSessionConfirmOpen}
        onOpenChange={setNewSessionConfirmOpen}
        variant="primary"
        title="إنشاء مقابلة جماعية جديدة"
        description={`هل أنت متأكد من رغبتك في إنشاء جلسة مقابلة جديدة للفوج «${group.nameAr}»؟`}
        confirmLabel="تأكيد الإنشاء"
        onConfirm={newSession}
      />
    </div>
  );
}
