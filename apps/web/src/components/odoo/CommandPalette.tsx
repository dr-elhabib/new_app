'use client';

import {
  Calendar,
  Compass,
  GraduationCap,
  LayoutDashboard,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import type { StudentRow } from '@oriachad/shared';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { apiFetch } from '@/lib/api';
import { cn } from '@/lib/utils';

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  category: 'nav' | 'action';
}

const DEFAULT_NAV_ITEMS: NavItem[] = [
  { id: 'dash', label: 'لوحة التحكم', href: '/', icon: LayoutDashboard, category: 'nav' },
  { id: 'students', label: 'قائمة التلاميذ', href: '/students', icon: Users, category: 'nav' },
  { id: 'interviews', label: 'المقابلات الفردية', href: '/casework/interviews', icon: Calendar, category: 'nav' },
  { id: 'follow-ups', label: 'المتابعات النفسية', href: '/casework/follow-ups', icon: Compass, category: 'nav' },
  { id: 'classes', label: 'الأقسام التربوية', href: '/classes', icon: GraduationCap, category: 'nav' },
  { id: 'year', label: 'برنامج النشاط السنوي', href: '/program/year', icon: Sparkles, category: 'nav' },
];

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  // Global Ctrl+K / Cmd+K listener
  useEffect(() => {
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  // Reset state when opening/closing
  useEffect(() => {
    if (!open) {
      setQuery('');
      setStudents([]);
      setSelectedIndex(0);
    }
  }, [open]);

  // Debounced student search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setStudents([]);
      setLoading(false);
      setSelectedIndex(0);
      return;
    }

    setLoading(true);
    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(() => {
      apiFetch<{ items: StudentRow[]; total: number }>(`/students?q=${encodeURIComponent(trimmed)}`)
        .then((res) => {
          setStudents(res.items || []);
          setSelectedIndex(0);
        })
        .catch(() => setStudents([]))
        .finally(() => setLoading(false));
    }, 150);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query]);

  // Compute items to display
  const isSearching = query.trim().length > 0;
  const navItems = isSearching
    ? DEFAULT_NAV_ITEMS.filter((item) => item.label.includes(query.trim()))
    : DEFAULT_NAV_ITEMS;

  const totalItemsCount = isSearching
    ? navItems.length + students.length
    : navItems.length;

  const handleSelectNav = (href: string) => {
    router.push(href);
    onOpenChange(false);
  };

  const handleSelectStudent = (id: number) => {
    router.push(`/students/${id}`);
    onOpenChange(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % (totalItemsCount || 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + totalItemsCount) % (totalItemsCount || 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (isSearching) {
        if (selectedIndex < navItems.length) {
          const item = navItems[selectedIndex];
          if (item) handleSelectNav(item.href);
        } else {
          const studentIndex = selectedIndex - navItems.length;
          const student = students[studentIndex];
          if (student) handleSelectStudent(student.id);
        }
      } else {
        const item = navItems[selectedIndex];
        if (item) handleSelectNav(item.href);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 overflow-hidden border-border bg-card shadow-2xl">
        <DialogHeader className="sr-only">
          <DialogTitle>لوحة الأوامر السريعة</DialogTitle>
        </DialogHeader>

        {/* Search Input Bar */}
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <Input
            autoFocus
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="ابحث عن تلميذ أو قسم أو صفحة…"
            className="h-9 border-none bg-transparent px-0 text-sm shadow-none focus-visible:ring-0 focus-visible:outline-none"
          />
          {loading && (
            <span className="text-xs text-muted-foreground animate-pulse">…</span>
          )}
        </div>

        {/* Aria live announcement for screen readers */}
        <div className="sr-only" aria-live="polite">
          {isSearching
            ? `تم العثور على ${students.length} تلميذ و ${navItems.length} صفحة`
            : 'اختر وجهة للتنقل إليها'}
        </div>

        {/* Results List */}
        <div
          role="listbox"
          aria-label="نتائج البحث"
          className="max-h-80 overflow-y-auto p-2 space-y-4"
        >
          {/* Navigation Section */}
          {navItems.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[11px] font-semibold text-muted-foreground">
                التنقل السريع
              </div>
              <ul className="space-y-0.5">
                {navItems.map((item, idx) => {
                  const Icon = item.icon;
                  const active = selectedIndex === idx;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => handleSelectNav(item.href)}
                        className={cn(
                          'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring text-start',
                          active
                            ? 'bg-primary text-primary-foreground font-semibold'
                            : 'text-foreground hover:bg-muted',
                        )}
                      >
                        <Icon className="size-4 shrink-0 opacity-80" aria-hidden="true" />
                        <span>{item.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Students Section */}
          {isSearching && (
            <div>
              <div className="px-2 py-1 text-[11px] font-semibold text-muted-foreground">
                التلاميذ ({students.length})
              </div>
              {students.length === 0 && !loading ? (
                <div className="py-4 text-center text-xs text-muted-foreground">
                  لم يتم العثور على تلميذ بهذا الاسم أو الرقم
                </div>
              ) : (
                <ul className="space-y-0.5">
                  {students.map((student, sIdx) => {
                    const itemIndex = navItems.length + sIdx;
                    const active = selectedIndex === itemIndex;
                    return (
                      <li key={student.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => handleSelectStudent(student.id)}
                          className={cn(
                            'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring text-start',
                            active
                              ? 'bg-primary text-primary-foreground font-semibold'
                              : 'text-foreground hover:bg-muted',
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary text-[10px] font-bold">
                              {student.fullName ? student.fullName.charAt(0) : <Users className="size-3" />}
                            </span>
                            <span className="truncate font-medium">{student.fullName}</span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] shrink-0">
                            <span className="rounded bg-secondary px-1.5 py-0.5 text-secondary-foreground font-semibold">
                              {student.classCode || 'بدون قسم'}
                            </span>
                            {student.matricule && (
                              <span className="font-mono text-muted-foreground tabular-nums">
                                {student.matricule}
                              </span>
                            )}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="flex items-center justify-between border-t border-border/80 bg-muted/20 px-3 py-1.5 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-2">
            <span>استخدم الأسهم <strong>↑↓</strong> للتنقل</span>
            <span>•</span>
            <span><strong>Enter</strong> للاختيار</span>
          </div>
          <div>
            <kbd className="rounded border border-border bg-card px-1 font-mono text-[10px]">
              Esc
            </kbd>{' '}
            للإغلاق
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
