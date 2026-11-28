import { describe, expect, it } from 'vitest';
import { menuFor } from '../menu';
import { UserRole } from '../domain/enums';
import { announcementCreateSchema, announcementUpdateSchema } from './announcements';

describe('announcementCreateSchema', () => {
  it('accepts valid full announcement payload and applies defaults', () => {
    const parsed = announcementCreateSchema.parse({
      titleAr: 'تحديث جديد',
      bodyMd: '- ميزة جديدة',
      kind: 'FEATURE',
      versionTag: 'v2.4.0',
      ctaLabel: 'جرّب الآن',
      ctaHref: '/casework/interviews',
    });
    expect(parsed.targetPlan).toBe('ALL');
    expect(parsed.priority).toBe(0);
    expect(parsed.isActive).toBe(true);
  });

  it('rejects partial CTA (ctaLabel without ctaHref and vice versa)', () => {
    expect(() =>
      announcementCreateSchema.parse({
        titleAr: 'إعلان',
        bodyMd: 'نص',
        kind: 'AD',
        ctaLabel: 'اضغط هنا',
      }),
    ).toThrow();
    expect(() =>
      announcementCreateSchema.parse({
        titleAr: 'إعلان',
        bodyMd: 'نص',
        kind: 'AD',
        ctaHref: '/subscription',
      }),
    ).toThrow();
  });

  it('rejects endsAt <= startsAt', () => {
    expect(() =>
      announcementCreateSchema.parse({
        titleAr: 'إعلان',
        bodyMd: 'نص',
        kind: 'VERSION',
        startsAt: '2026-12-01T10:00:00.000Z',
        endsAt: '2026-12-01T09:00:00.000Z',
      }),
    ).toThrow();
  });
});

describe('announcementUpdateSchema', () => {
  it('allows partial updates without requiring all fields', () => {
    const parsed = announcementUpdateSchema.parse({ isActive: false });
    expect(parsed.isActive).toBe(false);
  });
});

describe('admin menu', () => {
  it('includes announcements item for ADMIN role', () => {
    const items = menuFor(UserRole.ADMIN, null);
    expect(
      items.some(
        (i) => i.key === 'announcements' && i.href === '/admin/announcements' && i.available,
      ),
    ).toBe(true);
  });
});
