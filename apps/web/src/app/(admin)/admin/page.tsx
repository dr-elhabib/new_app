'use client';

import type {
  AuditLogEntryView,
  MemberRow,
  SchoolYearAdminView,
} from '@oriachad/shared';
import {
  Activity,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Compass,
  FolderCog,
  Layers,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useSession } from '@/lib/session';
import { adminAuditService } from '@/services/admin-audit.service';
import { adminMembersService } from '@/services/admin-members.service';
import { adminSchoolYearsService } from '@/services/admin-school-years.service';

interface AdminDashboardState {
  pendingItems: MemberRow[];
  pendingTotal: number | null;
  activeTotal: number | null;
  auditItems: AuditLogEntryView[];
  years: SchoolYearAdminView[];
  errors: string[];
}

const QUICK_LINKS = [
  { href: '/admin/members', label: 'الأعضاء وطلبات الانضمام', icon: Users },
  { href: '/admin/cards', label: 'البطاقات المرجعية', icon: ClipboardList },
  { href: '/admin/card-lookups', label: 'معطيات البطاقات', icon: Layers },
  { href: '/admin/diagnoses', label: 'دليل التشخيص', icon: Stethoscope },
  { href: '/admin/diagnosis-resources', label: 'موارد التشخيص', icon: FolderCog },
  { href: '/admin/school-years', label: 'السنوات الدراسية', icon: Calendar },
  { href: '/admin/orientation-profiles', label: 'ملمح شعب التوجيه', icon: Compass },
] as const;

function AdminDashboardSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6" aria-live="polite" aria-busy="true">
      <div className="space-y-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    </div>
  );
}

function resolveActiveYearLabel(years: SchoolYearAdminView[], currentYearId: number | null): string | null {
  const current = currentYearId ? years.find((y) => y.id === currentYearId) : undefined;
  if (current) return current.label;
  const published = years.find((y) => y.published);
  return published?.label ?? years[0]?.label ?? null;
}

export default function AdminDashboardPage() {
  const { session } = useSession();
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<AdminDashboardState>({
    pendingItems: [],
    pendingTotal: null,
    activeTotal: null,
    auditItems: [],
    years: [],
    errors: [],
  });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [pendingRes, activeRes, auditRes, yearsRes] = await Promise.allSettled([
        adminMembersService.list({ status: 'PENDING', page: 1, pageSize: 5 }),
        adminMembersService.list({ status: 'ACTIVE', page: 1, pageSize: 1 }),
        adminAuditService.list({ page: 1, pageSize: 5 }),
        adminSchoolYearsService.list(),
      ]);

      if (cancelled) return;

      const errors: string[] = [];
      let pendingItems: MemberRow[] = [];
      let pendingTotal: number | null = null;
      if (pendingRes.status === 'fulfilled') {
        pendingItems = pendingRes.value.items;
        pendingTotal = pendingRes.value.total;
      } else {
        errors.push(
          pendingRes.reason instanceof Error
            ? pendingRes.reason.message
            : 'تعذر تحميل طلبات الانضمام المعلقة.',
        );
      }

      let activeTotal: number | null = null;
      if (activeRes.status === 'fulfilled') {
        activeTotal = activeRes.value.total;
      } else {
        errors.push(
          activeRes.reason instanceof Error
            ? activeRes.reason.message
            : 'تعذر تحميل إحصائيات الأعضاء.',
        );
      }

      let auditItems: AuditLogEntryView[] = [];
      if (auditRes.status === 'fulfilled') {
        auditItems = auditRes.value.items;
      } else {
        errors.push(
          auditRes.reason instanceof Error ? auditRes.reason.message : 'تعذر تحميل سجل التدقيق.',
        );
      }

      let years: SchoolYearAdminView[] = [];
      if (yearsRes.status === 'fulfilled') {
        years = yearsRes.value;
      } else {
        errors.push(
          yearsRes.reason instanceof Error
            ? yearsRes.reason.message
            : 'تعذر تحميل السنوات الدراسية.',
        );
      }

      setState({
        pendingItems,
        pendingTotal,
        activeTotal,
        auditItems,
        years,
        errors,
      });
      setLoading(false);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeYearLabel = useMemo(
    () => resolveActiveYearLabel(state.years, session?.currentYearId ?? null),
    [state.years, session?.currentYearId],
  );

  if (loading) {
    return <AdminDashboardSkeleton />;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2 text-xs font-medium text-primary">
          <ShieldCheck className="size-4" aria-hidden="true" />
          <span>مساحة مدير النظام</span>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          لوحة تحكم الإدارة
        </h1>
        <p className="text-sm text-muted-foreground">
          مرحبًا {session?.user.fullName ?? 'مدير النظام'} — متابعة طلبات العضوية، السنوات الدراسية، وسجل النظام.
        </p>
      </div>

      {state.errors.length > 0 && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {state.errors[0]}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">طلبات معلقة</CardTitle>
            <Users className="size-4 text-amber-600" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-foreground">
              {state.pendingTotal !== null ? state.pendingTotal : '—'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">الأعضاء النشطون</CardTitle>
            <UserCheck className="size-4 text-emerald-600" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-foreground">
              {state.activeTotal !== null ? state.activeTotal : '—'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">السنة الدراسية</CardTitle>
            <Calendar className="size-4 text-primary" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-lg font-bold text-foreground">
              {activeYearLabel ?? 'غير محددة'}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base font-semibold">طلبات الانضمام المعلقة</CardTitle>
            <Link
              href="/admin/members"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>مراجعة الطلبات</span>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent>
            {state.pendingItems.length === 0 ? (
              <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
                <span>لا توجد طلبات انضمام معلقة</span>
              </div>
            ) : (
              <ul className="divide-y divide-border/60">
                {state.pendingItems.map((member) => (
                  <li key={member.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{member.fullName}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {member.establishmentName} · {member.email}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                      معلق
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base font-semibold">آخر أحداث سجل التدقيق</CardTitle>
            <Link
              href="/admin/audit-log"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>عرض السجل</span>
              <ArrowLeft className="size-3.5" aria-hidden="true" />
            </Link>
          </CardHeader>
          <CardContent>
            {state.auditItems.length === 0 ? (
              <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <Activity className="size-4 text-muted-foreground" aria-hidden="true" />
                <span>لا توجد أحداث مسجلة بعد</span>
              </div>
            ) : (
              <ul className="divide-y divide-border/60">
                {state.auditItems.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground" dir="ltr">
                        {entry.action}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {entry.actorName ?? entry.actorEmail ?? 'النظام'}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground" dir="ltr">
                      {entry.at.slice(0, 10)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-semibold">إدارة وحدات المنصة</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {QUICK_LINKS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-3 rounded-lg border border-border/70 bg-card p-3 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-muted/40"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
