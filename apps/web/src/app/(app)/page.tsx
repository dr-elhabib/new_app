'use client';

import { Calendar, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import type { ClassRow, StudentSearchResult, TodayView } from '@oriachad/shared';
import { InterviewFormModal } from '@/app/(app)/casework/interviews/components/InterviewFormModal';
import { OverdueTasksCard } from '@/components/home/OverdueTasksCard';
import { QuickSearchBar } from '@/components/home/QuickSearchBar';
import { SetupWizard } from '@/components/home/SetupWizard';
import { StaleFollowUpsCard } from '@/components/home/StaleFollowUpsCard';
import { TermGradeProgressCard } from '@/components/home/TermGradeProgressCard';
import { TodayInterviewsCard } from '@/components/home/TodayInterviewsCard';
import { WeekTasksCard } from '@/components/home/WeekTasksCard';
import { ControlPanel } from '@/components/odoo/ControlPanel';
import { StudentFormDialog } from '@/components/students/StudentFormDialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/use-toast';
import { formatDayAr } from '@/lib/dashboard-format';
import { useUrlParam } from '@/lib/use-url-param';
import { classesService } from '@/services/classes.service';
import { dashboardService } from '@/services/dashboard.service';
import { studentsService } from '@/services/students.service';

const TERM_AR: Record<string, string> = {
  T1: 'الفصل الأول',
  T2: 'الفصل الثاني',
  T3: 'الفصل الثالث',
};

function DashboardLoading() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 p-6" aria-live="polite" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-64" />
      </div>
      <Skeleton className="h-32 w-full rounded-xl" />
      <Skeleton className="h-14 w-full rounded-xl" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-60 w-full rounded-xl" />
        <Skeleton className="h-60 w-full rounded-xl" />
        <Skeleton className="h-60 w-full rounded-xl" />
        <Skeleton className="h-60 w-full rounded-xl" />
      </div>
      <Skeleton className="h-28 w-full rounded-xl" />
    </div>
  );
}

function DashboardContent() {
  const router = useRouter();
  const [data, setData] = useState<TodayView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useUrlParam('q');
  const [results, setResults] = useState<StudentSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const [interviewModalOpen, setInterviewModalOpen] = useState(false);
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [classes, setClasses] = useState<ClassRow[]>([]);

  const loadDashboard = useCallback((signal?: AbortSignal) => {
    dashboardService
      .today(signal)
      .then(setData)
      .catch((e: unknown) => {
        if (signal?.aborted) return;
        setError(e instanceof Error ? e.message : 'فشل تحميل صفحة اليوم.');
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadDashboard(controller.signal);
    return () => controller.abort();
  }, [loadDashboard]);

  useEffect(() => {
    if (!studentModalOpen || classes.length > 0) return;
    classesService
      .list()
      .then(setClasses)
      .catch(() => {
        /* StudentFormDialog handles empty class list gracefully */
      });
  }, [studentModalOpen, classes.length]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(() => {
      studentsService
        .search(term)
        .then(setResults)
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  if (error) {
    return (
      <div className="mx-auto max-w-6xl p-6">
        <div
          role="alert"
          className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </div>
      </div>
    );
  }

  if (!data) {
    return <DashboardLoading />;
  }

  const termLabel = data.gradeProgress
    ? (TERM_AR[data.gradeProgress.term] ?? data.gradeProgress.term)
    : null;
  const greetingTitle = data.adviserName ? `مرحباً، أ. ${data.adviserName}` : 'مرحباً';
  const headerSubtitle = [data.schoolName, formatDayAr(data.today), termLabel]
    .filter(Boolean)
    .join(' • ');

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-6">
      <ControlPanel
        breadcrumbs={[
          { label: 'الرئيسية', href: '/' },
          { label: 'لوحة التحكم' },
        ]}
        title={greetingTitle}
        subtitle={headerSubtitle}
        secondaryActions={
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-9 gap-1.5 rounded-lg border-border bg-card px-3.5 text-xs font-semibold text-foreground hover:bg-muted/50"
          >
            <Link href="/program/year">
              <Calendar className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>برنامج السنة</span>
            </Link>
          </Button>
        }
        primaryAction={{
          label: 'مقابلة جديدة',
          onClick: () => setInterviewModalOpen(true),
          icon: <Plus className="size-3.5" aria-hidden="true" />,
        }}
      />

      <SetupWizard setup={data.setup} />

      <QuickSearchBar
        query={q}
        onQueryChange={setQ}
        searching={searching}
        results={results}
        onNewStudent={() => setStudentModalOpen(true)}
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <TodayInterviewsCard
          today={data.today}
          interviews={data.interviewsToday}
          onScheduleInterview={() => setInterviewModalOpen(true)}
        />
        <WeekTasksCard tasks={data.tasksThisWeek} />
        <OverdueTasksCard today={data.today} tasks={data.overdueTasks} />
        <StaleFollowUpsCard today={data.today} followUps={data.staleFollowUps} />
      </div>

      <TermGradeProgressCard gradeProgress={data.gradeProgress} />

      <InterviewFormModal
        open={interviewModalOpen}
        onClose={() => setInterviewModalOpen(false)}
        onSuccess={(result, startImmediately) => {
          setInterviewModalOpen(false);
          if (startImmediately) {
            router.push(`/casework/interviews/${result.id}`);
          } else {
            toast({ title: 'تمت إضافة المقابلة بنجاح' });
            loadDashboard();
          }
        }}
      />

      <StudentFormDialog
        open={studentModalOpen}
        onOpenChange={setStudentModalOpen}
        mode="create"
        classes={classes}
        onSuccess={() => {
          setStudentModalOpen(false);
          loadDashboard();
        }}
      />
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent />
    </Suspense>
  );
}
