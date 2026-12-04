'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { type ClassRow, classNeedsSpecialty, unofferedSpecialtyMessage } from '@oriachad/shared';
import { toast } from '@/components/ui/use-toast';
import { offerSavedMessage } from '@/lib/specialties-format';
import { profileService } from '@/services/profile.service';

export interface ClassSpecialtyNoticesProps {
  classes: ClassRow[];
  /** Called after the offer changed, so the host reloads its classes. */
  onOfferChanged: () => void;
}

/**
 * Banner over the classes list: how many 2AS/3AS TM/LE classes still have no specialty, and one
 * notice per class whose detected specialty the establishment does not offer yet, with a button
 * that adds it to the offer.
 */
export function ClassSpecialtyNotices({ classes, onOfferChanged }: ClassSpecialtyNoticesProps) {
  const [addingId, setAddingId] = useState<number | null>(null);

  const missing = classes.filter((c) => classNeedsSpecialty(c.code) && c.specialtyId === null);
  const pending = missing.flatMap((cls) =>
    cls.pendingSpecialty ? [{ cls, specialty: cls.pendingSpecialty }] : [],
  );

  if (missing.length === 0) return null;

  const handleAdd = async (classId: number, specialtyId: number) => {
    setAddingId(classId);
    try {
      const offered = await profileService.getSpecialties();
      const next = offered.includes(specialtyId) ? offered : [...offered, specialtyId];
      const result = await profileService.saveSpecialties(next);
      toast({
        title: offerSavedMessage(result.filledClasses),
        variant: 'success',
      });
      onOfferChanged();
    } catch (err: unknown) {
      toast({
        title: err instanceof Error ? err.message : 'تعذر إضافة التخصص',
        variant: 'destructive',
      });
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div
      role="status"
      className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 space-y-2"
    >
      <div className="flex flex-wrap items-center gap-2">
        <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
        <span className="font-semibold">{missing.length} أقسام بلا تخصص</span>
        <Link href="/establishment" className="text-xs underline underline-offset-2">
          التخصصات المتوفرة في المؤسسة
        </Link>
      </div>
      {pending.length > 0 && (
        <ul className="space-y-1.5">
          {pending.map(({ cls, specialty }) => (
            <li key={cls.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>{unofferedSpecialtyMessage(specialty.nameAr, cls.code)}</span>
              <button
                type="button"
                onClick={() => handleAdd(cls.id, specialty.id)}
                disabled={addingId !== null}
                className="inline-flex h-7 items-center rounded-lg border border-amber-300 bg-white px-3 font-semibold hover:bg-amber-100 disabled:opacity-50"
              >
                {addingId === cls.id ? 'جاري الإضافة…' : 'إضافة التخصص'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
