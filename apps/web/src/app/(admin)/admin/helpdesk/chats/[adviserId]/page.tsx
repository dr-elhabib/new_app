'use client';

import { use } from 'react';
import { AdminMessenger } from '@/components/helpdesk/AdminMessenger';

export default function AdminHelpdeskChatDetailPage({
  params,
}: {
  params: Promise<{ adviserId: string }>;
}) {
  const { adviserId } = use(params);
  const parsed = Number(adviserId);
  return <AdminMessenger initialAdviserId={Number.isInteger(parsed) && parsed > 0 ? parsed : null} />;
}
