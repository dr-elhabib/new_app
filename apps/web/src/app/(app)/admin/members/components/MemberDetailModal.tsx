'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  History,
  Mail,
  PauseCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { AccountStatus, type MemberDetailView, type SchoolType, UserRole } from '@oriachad/shared';
import { OdooConfirmDialog } from '@/components/odoo/widgets';
import { Switch } from '@/components/ui/form/switch';
import { getInitials } from '@/lib/utils';
import { adminMembersService } from '@/services/admin-members.service';

const STATUS_LABELS: Record<AccountStatus, string> = {
  PENDING: 'قيد المراجعة',
  ACTIVE: 'مفعّل',
  REJECTED: 'مرفوض',
  SUSPENDED: 'معلّق',
};

const STATUS_BADGE_CLASSES: Record<AccountStatus, string> = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-800 border-rose-200',
  SUSPENDED: 'bg-slate-100 text-slate-700 border-slate-300',
};

const STATUS_DOT_CLASSES: Record<AccountStatus, string> = {
  PENDING: 'bg-amber-500',
  ACTIVE: 'bg-emerald-500',
  REJECTED: 'bg-rose-500',
  SUSPENDED: 'bg-slate-400',
};

const SCHOOL_TYPE_LABELS: Record<SchoolType, string> = {
  PRIMARY: 'ابتدائي',
  MIDDLE: 'متوسط',
  SECONDARY: 'ثانوي',
};

const PLAN_LABELS: Record<string, string> = {
  TRIAL: 'تجريبي',
  ANNUAL: 'سنوي',
};

function formatDateTimeAr(iso: string): string {
  const d = new Date(iso);
  const datePart = d.toLocaleDateString('ar-DZ', { day: 'numeric', month: 'long', year: 'numeric' });
  const timePart = d.toLocaleTimeString('ar-DZ', { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${datePart} • ${timePart}`;
}

function formatDateSlash(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return isoDate;
}

function getSubscriptionStats(startsOn: string, endsOn: string): { remainingDays: number; progressPct: number } {
  const start = new Date(`${startsOn}T00:00:00`).getTime();
  const end = new Date(`${endsOn}T00:00:00`).getTime();
  const now = Date.now();
  const totalMs = Math.max(1, end - start);
  const elapsedMs = Math.min(totalMs, Math.max(0, now - start));
  const remainingDays = Math.max(0, Math.ceil((end - now) / (1000 * 60 * 60 * 24)));
  const progressPct = Math.round((elapsedMs / totalMs) * 100);
  return { remainingDays, progressPct };
}

export interface MemberDetailModalProps {
  open: boolean;
  userId: number | null;
  onClose: () => void;
  onRejectRequest: (userId: number) => void;
  onActionSuccess: () => void;
}

/** Self-contained modal displaying full details of an adviser/member account for admin review. */
export function MemberDetailModal({
  open,
  userId,
  onClose,
  onRejectRequest,
  onActionSuccess,
}: MemberDetailModalProps) {
  const [detail, setDetail] = useState<MemberDetailView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mutating, setMutating] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'ACTIVATE' | 'SUSPEND' | 'REINSTATE' | null>(
    null,
  );
  const [copiedField, setCopiedField] = useState<'email' | 'phone' | null>(null);

  useEffect(() => {
    if (!open || userId === null) {
      setDetail(null);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    adminMembersService
      .getById(userId)
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'فشل تحميل تفاصيل المستخدم');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, userId]);

  if (!open || userId === null) return null;

  const handleCopy = (field: 'email' | 'phone', value: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1500);
    }
  };

  const runAction = async (fn: () => Promise<unknown>, closeAfter = true) => {
    setMutating(true);
    setError(null);
    try {
      await fn();
      onActionSuccess();
      if (closeAfter) {
        onClose();
      } else {
        const refreshed = await adminMembersService.getById(userId);
        setDetail(refreshed);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر تنفيذ الإجراء');
    } finally {
      setMutating(false);
    }
  };

  const resolvedSchoolType = detail?.establishment?.schoolType ?? detail?.schoolType ?? null;
  const subStats = detail?.subscription
    ? getSubscriptionStats(detail.subscription.startsOn, detail.subscription.endsOn)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-detail-title"
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden text-start"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 bg-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-11 rounded-xl bg-slate-100 border border-slate-200/80 flex items-center justify-center text-sm font-bold text-slate-700 shrink-0">
              {detail ? getInitials(detail.fullName) : '—'}
            </div>
            <div className="space-y-0.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="member-detail-title" className="text-base font-bold text-slate-900 truncate">
                  {detail ? detail.fullName : `تفاصيل المستخدم #${userId}`}
                </h2>
                {detail ? (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_BADGE_CLASSES[detail.status]}`}
                  >
                    <span className={`size-1.5 rounded-full ${STATUS_DOT_CLASSES[detail.status]}`} />
                    {STATUS_LABELS[detail.status]}
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <span className="font-mono tabular-nums" dir="ltr">#{userId}</span>
                {detail ? (
                  <>
                    <span>•</span>
                    <User className="size-3" />
                    <span>
                      {detail.role === UserRole.ADMIN ? 'مدير (ADMIN)' : 'مستشار توجيه (ADVISER)'}
                    </span>
                  </>
                ) : null}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors shrink-0"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 min-h-0">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">جاري تحميل تفاصيل المستخدم…</div>
          ) : error && !detail ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
              {error}
            </div>
          ) : detail ? (
            <>
              {error ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  {error}
                </div>
              ) : null}

              {detail.rejectionReason ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs space-y-1">
                  <div className="font-semibold text-rose-900 flex items-center gap-1.5">
                    <XCircle className="size-3.5 shrink-0" />
                    <span>سبب الرفض</span>
                  </div>
                  <p className="text-rose-800 leading-relaxed">{detail.rejectionReason}</p>
                </div>
              ) : null}

              {/* Account & Contact Info */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <User className="size-3.5 text-slate-400" />
                  <span>بيانات الحساب والاتصال</span>
                </h3>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 text-xs">
                  <div>
                    <dt className="text-slate-400 flex items-center gap-1">
                      <Mail className="size-3" />
                      <span>البريد الإلكتروني</span>
                    </dt>
                    <dd className="mt-1.5 font-semibold text-slate-900 flex flex-wrap items-center gap-1.5">
                      <span dir="ltr">{detail.email}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy('email', detail.email)}
                        aria-label="نسخ البريد الإلكتروني"
                        className="rounded p-0.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition-colors"
                      >
                        {copiedField === 'email' ? (
                          <Check className="size-3 text-emerald-600" />
                        ) : (
                          <Copy className="size-3" />
                        )}
                      </button>
                      {detail.emailVerifiedAt ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <CheckCircle2 className="size-2.5" />
                          موثّق
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                          غير موثّق
                        </span>
                      )}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-slate-400 flex items-center gap-1">
                      <Phone className="size-3" />
                      <span>رقم الهاتف</span>
                    </dt>
                    <dd className="mt-1.5 font-semibold text-slate-900 flex items-center gap-1.5 tabular-nums">
                      <span dir="ltr">{detail.phone || '—'}</span>
                      {detail.phone ? (
                        <button
                          type="button"
                          onClick={() => handleCopy('phone', detail.phone)}
                          aria-label="نسخ رقم الهاتف"
                          className="rounded p-0.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition-colors"
                        >
                          {copiedField === 'phone' ? (
                            <Check className="size-3 text-emerald-600" />
                          ) : (
                            <Copy className="size-3" />
                          )}
                        </button>
                      ) : null}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-slate-400 flex items-center gap-1">
                      <Calendar className="size-3" />
                      <span>تاريخ التسجيل</span>
                    </dt>
                    <dd className="mt-1.5 font-semibold text-slate-800 tabular-nums">
                      {formatDateTimeAr(detail.createdAt)}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-slate-400 flex items-center gap-1">
                      <Clock className="size-3" />
                      <span>آخر تحديث</span>
                    </dt>
                    <dd className="mt-1.5 font-semibold text-slate-800 tabular-nums">
                      {formatDateTimeAr(detail.updatedAt)}
                    </dd>
                  </div>

                  <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between gap-2">
                    <div>
                      <dt className="text-slate-400 flex items-center gap-1">
                        <ShieldCheck className="size-3" />
                        <span>تعديل السنوات السابقة</span>
                      </dt>
                      <dd className="mt-1 font-semibold text-slate-800">
                        {detail.canEditPastYears ? 'مفعّل (مسموح بالتعديل)' : 'معطّل'}
                      </dd>
                    </div>
                    {detail.status === AccountStatus.ACTIVE ? (
                      <Switch
                        checked={detail.canEditPastYears}
                        disabled={mutating}
                        aria-label="تفعيل أو إيقاف تعديل السنوات السابقة"
                        onCheckedChange={(next) =>
                          void runAction(
                            () =>
                              adminMembersService.setPastYearEdit(detail.id, {
                                enabled: next,
                              }),
                            false,
                          )
                        }
                      />
                    ) : null}
                  </div>
                </dl>
              </section>

              {/* Establishment Info */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Building2 className="size-3.5 text-slate-400" />
                  <span>بيانات المؤسسة</span>
                </h3>
                {detail.establishment ? (
                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 text-xs">
                    <div>
                      <dt className="text-slate-400">اسم المؤسسة</dt>
                      <dd className="mt-1 font-semibold text-slate-900">{detail.establishment.name}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">الطور التعليمي</dt>
                      <dd className="mt-1">
                        {resolvedSchoolType ? (
                          <span className="inline-flex items-center rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                            {SCHOOL_TYPE_LABELS[resolvedSchoolType]}
                          </span>
                        ) : (
                          '—'
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">الولاية / البلدية</dt>
                      <dd className="mt-1 font-semibold text-slate-800">
                        {detail.establishment.wilaya} — {detail.establishment.commune}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">الرمز الوزاري</dt>
                      <dd className="mt-1 font-mono text-slate-700 tabular-nums" dir="ltr">
                        {detail.establishment.ministryCode ?? '—'}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 text-xs text-slate-500">
                    لا توجد مؤسسة مرتبطة بهذا الحساب.
                  </div>
                )}
              </section>

              {/* Subscription Info */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <CreditCard className="size-3.5 text-slate-400" />
                    <span>الاشتراك</span>
                  </h3>
                  {subStats ? (
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
                      {subStats.remainingDays > 0 ? `متبقي ${subStats.remainingDays} يوماً` : 'منتهي'}
                    </span>
                  ) : null}
                </div>
                {detail.subscription && subStats ? (
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 space-y-3 text-xs">
                    <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <dt className="text-slate-400">الخطة الحالية</dt>
                        <dd className="mt-1.5">
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            <Sparkles className="size-3" />
                            {PLAN_LABELS[detail.subscription.plan] ?? detail.subscription.plan}
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">تاريخ البداية</dt>
                        <dd className="mt-1.5 font-semibold text-slate-900 tabular-nums" dir="ltr">
                          {formatDateSlash(detail.subscription.startsOn)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-400">تاريخ الانتهاء</dt>
                        <dd className="mt-1.5 font-semibold text-slate-900 tabular-nums" dir="ltr">
                          {formatDateSlash(detail.subscription.endsOn)}
                        </dd>
                      </div>
                    </dl>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className="h-full rounded-full bg-slate-900 transition-[width]"
                        style={{ width: `${subStats.progressPct}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/40 p-4 text-xs text-slate-500">
                    لا يوجد اشتراك مسجّل لهذا الحساب.
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div>
            {detail ? (
              <Link
                href={`/admin/audit-log?actorUserId=${detail.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <History className="size-3.5 text-slate-500" />
                <span>سجل التدقيق</span>
              </Link>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {detail?.status === AccountStatus.PENDING ? (
              <>
                <button
                  type="button"
                  disabled={mutating}
                  onClick={() => {
                    onClose();
                    onRejectRequest(detail.id);
                  }}
                  className="inline-flex items-center rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 transition-colors"
                >
                  رفض الطلب
                </button>
                <button
                  type="button"
                  disabled={mutating}
                  onClick={() => setConfirmAction('ACTIVATE')}
                  className="inline-flex items-center rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                >
                  تفعيل الحساب
                </button>
              </>
            ) : null}

            {detail?.status === AccountStatus.ACTIVE ? (
              <button
                type="button"
                disabled={mutating}
                onClick={() => setConfirmAction('SUSPEND')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50 transition-colors"
              >
                <PauseCircle className="size-3.5" />
                <span>تعليق الحساب</span>
              </button>
            ) : null}

            {detail?.status === AccountStatus.SUSPENDED ? (
              <button
                type="button"
                disabled={mutating}
                onClick={() => setConfirmAction('REINSTATE')}
                className="inline-flex items-center rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors"
              >
                إعادة التفعيل
              </button>
            ) : null}

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              إغلاق
            </button>
          </div>
        </div>

        <OdooConfirmDialog
          open={confirmAction !== null && detail !== null}
          onOpenChange={(isOpen) => !isOpen && setConfirmAction(null)}
          variant={confirmAction === 'SUSPEND' ? 'warning' : 'primary'}
          title={
            confirmAction === 'SUSPEND'
              ? 'تعليق حساب المستشار'
              : confirmAction === 'REINSTATE'
                ? 'إعادة تفعيل الحساب'
                : 'تفعيل حساب المستشار'
          }
          description={
            confirmAction === 'SUSPEND'
              ? `هل أنت متأكد من رغبتك في تعليق حساب "${detail?.fullName ?? ''}"؟ لن يتمكن من الدخول إلى المنصة.`
              : confirmAction === 'REINSTATE'
                ? `هل أنت متأكد من رغبتك في إعادة تفعيل حساب "${detail?.fullName ?? ''}"؟`
                : `هل أنت متأكد من رغبتك في تفعيل حساب "${detail?.fullName ?? ''}"؟`
          }
          confirmLabel={
            confirmAction === 'SUSPEND'
              ? 'تأكيد التعليق'
              : confirmAction === 'REINSTATE'
                ? 'تأكيد إعادة التفعيل'
                : 'تأكيد التفعيل'
          }
          onConfirm={async () => {
            if (!detail) return;
            if (confirmAction === 'ACTIVATE') {
              await runAction(() => adminMembersService.activate({ userIds: [detail.id] }));
            } else if (confirmAction === 'SUSPEND') {
              await runAction(() => adminMembersService.suspend(detail.id));
            } else if (confirmAction === 'REINSTATE') {
              await runAction(() => adminMembersService.reinstate(detail.id));
            }
          }}
        />
      </div>
    </div>
  );
}
