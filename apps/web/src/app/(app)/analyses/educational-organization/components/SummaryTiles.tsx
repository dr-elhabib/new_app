import { Building2, DoorOpen, PlusSquare, UserCheck, UserMinus, Users, UserX } from 'lucide-react';
import type { OrganizationResult } from '@oriachad/shared';
import { ListPageKpiCard, ListPageKpiRow } from '@/components/list-page';

function pct(part: number, total: number): string {
  if (total <= 0) return '0٪';
  return `${Math.round((part / total) * 100)}٪`;
}

export function SummaryTiles({ result }: { result: OrganizationResult }) {
  const est = result.establishment;
  const c = est.counts;

  return (
    <ListPageKpiRow columns={4}>
      <ListPageKpiCard
        label="التعداد الحالي"
        value={c.registered}
        hint={`${c.unknown > 0 ? `غير مصنّف: ${c.unknown}` : 'لكل التلاميذ معدل'}`}
        icon={<Users className="size-4" aria-hidden="true" />}
        tone="sky"
      />
      <ListPageKpiCard
        label="ناجحون متوقعون"
        value={`${c.pass} (${pct(c.pass, c.registered)})`}
        hint={`معيدون: ${c.repeat} (${pct(c.repeat, c.registered)})`}
        icon={<UserCheck className="size-4" aria-hidden="true" />}
        tone="emerald"
      />
      <ListPageKpiCard
        label="متسربون متوقعون"
        value={`${c.leave} (${pct(c.leave, c.registered)})`}
        hint={`وافدون: ${c.arrivals} · محوّلون: ${c.transfersOut}`}
        icon={c.leave > 0 ? <UserX className="size-4" aria-hidden="true" /> : <UserMinus className="size-4" aria-hidden="true" />}
        tone="amber"
      />
      <ListPageKpiCard
        label="تعداد السنة القادمة"
        value={c.headcount}
        hint={`الأفواج: ${est.groupsNeeded} لازمة / ${est.approvedGroups} معتمدة`}
        icon={<Building2 className="size-4" aria-hidden="true" />}
        tone="violet"
      />
      <ListPageKpiCard
        label="أفواج جديدة مقترحة"
        value={est.keptNew}
        hint={est.proposedNew > 0 ? `مقترح مبدئي: ${est.proposedNew}` : 'الأفواج المعتمدة كافية'}
        icon={<PlusSquare className="size-4" aria-hidden="true" />}
        tone={est.keptNew > 0 ? 'rose' : 'emerald'}
      />
      {est.rooms !== null && (
        <ListPageKpiCard
          label="الحجرات"
          value={`${est.approvedGroups + est.keptNew} / ${est.rooms}`}
          hint={est.roomShortfall > 0 ? `عجز: ${est.roomShortfall} حجرة` : 'كافية'}
          icon={<DoorOpen className="size-4" aria-hidden="true" />}
          tone={est.roomShortfall > 0 ? 'rose' : 'emerald'}
        />
      )}
    </ListPageKpiRow>
  );
}
