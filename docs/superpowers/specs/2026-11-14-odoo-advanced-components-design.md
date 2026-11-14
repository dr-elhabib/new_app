# Design Document: Advanced Odoo Components System for Oriachad 2

**Date:** 2026-11-14  
**Status:** Ready for Review  
**Target:** `apps/web` (Next.js App Router, Tailwind CSS, RTL First)

---

## 1. Intent and Why

Having established the foundational **Hybrid Odoo-Oriachad** architecture (SlimSidebar, ControlPanel, OdooSheet, Chatter, and List/Kanban view switcher), counselors now need faster daily keyboard access, clear at-a-glance record flags, structured activity scheduling, and visual casework tracking.

This second phase introduces four high-value enterprise components from Odoo 17/18:
1. **`Ctrl+K` Omni-Search Command Palette:** Accelerates counselor lookup of students and modules without touching the mouse.
2. **Corner Ribbon (`web_ribbon`):** Instantly highlights administrative statuses (e.g. *مشطوب*, *محول*, *معيد*) on document sheets without cluttering content.
3. **Chatter Activity Scheduler Popover (`mail.activity`):** Allows scheduling structured upcoming counselor interventions (*استدعاء ولي أمر*, *مقابلة فردية*, *متابعة نفسية*) with deadlines.
4. **Multi-Stage Kanban Pipeline (`KanbanPipeline`):** Multi-column workflow board for casework follow-ups (*متابعة جديدة* ← *قيد التكفل* ← *تم الحل*), providing clear visibility over active cases.

---

## 2. Component Specifications

### 2.1 `CommandPalette` (`Ctrl+K` Omni-Search)
* **Location:** `apps/web/src/components/odoo/CommandPalette.tsx`
* **Trigger:** Keyboard shortcut `Ctrl+K` / `Cmd+K`, or search button shortcut pill in the top header.
* **Architecture:**
  - Accessible modal dialog built on `@radix-ui/react-dialog` with backdrop blur.
  - Search input with automatic debounced API search (`/api/students?q=...`).
  - Categorized result list:
    1. **التنقل السريع (Navigation):** Direct jump to app modules (*لوحة التحكم*, *التلاميذ*, *المقابلات*, *الأقسام*, *المتابعات*, *برنامج السنة*).
    2. **التلاميذ (Students):** Real-time matching students displaying student avatar, full name, class section (*4م1*), and matricule.
    3. **الإجراءات السريعة (Actions):** Direct action triggers (*جدولة مقابلة جديدة*, *إضافة قسم*, *تصدير القوائم*).
  - Keyboard navigation: `ArrowDown`/`ArrowUp` to navigate, `Enter` to open, `Escape` to close.

### 2.2 Corner Ribbon (`OdooRibbon`)
* **Location:** `apps/web/src/components/odoo/OdooRibbon.tsx` & integration in `OdooSheet.tsx`
* **Visual Style:**
  - Angular 45-degree corner banner in the start corner of `OdooSheet`.
  - Pure CSS transformation with subtle shadow and crisp contrast.
* **Pre-configured Variants:**
  - `danger` (Red/Rose): *مشطوب* (Removed/Expelled), *ملغاة* (Cancelled).
  - `warning` (Amber): *معيد* (Repeater), *ملاحظة خاصة* (Special attention).
  - `info` (Blue/Cyan): *محول* (Transferred).
  - `success` (Emerald): *تم التكفل* (Resolved).
* **Usage:** Appears on `StudentDetailPage` when status is not ACTIVE or repeating, and on `InterviewDetailPage` when cancelled.

### 2.3 Chatter Activity Scheduler (`ActivitySchedulerDialog`)
* **Location:** `apps/web/src/components/odoo/ActivitySchedulerDialog.tsx`
* **Trigger:** Clicking "جدولة نشاط" button in `Chatter.tsx`.
* **Form Fields:**
  - **نوع النشاط (Activity Type):** Radio buttons or selector:
    - *مقابلة فردية* (Individual Interview)
    - *استدعاء ولي أمر* (Parent Summons)
    - *جلسة إرشاد وتوجيه* (Guidance Session)
    - *متابعة نفسية / سلوكية* (Psychological/Behavioral Follow-up)
  - **تاريخ الإنجاز (Due Date):** Date input with today + 1 day default.
  - **ملاحظة أو هدف النشاط (Objective / Summary):** Text field for counselor objectives.
* **Output:** Appends the scheduled activity into the Chatter timeline feed with an upcoming indicator.

### 2.4 Multi-Stage Kanban Pipeline (`KanbanPipeline`)
* **Location:** `apps/web/src/components/odoo/KanbanPipeline.tsx`
* **Target View:** `/casework/follow-ups` (Casework Follow-Ups collection).
* **Architecture:**
  - Reusable column container accepting stages:
    - `NEW`: *متابعة جديدة* (Blue indicator)
    - `IN_PROGRESS`: *قيد التكفل والتقييم* (Amber indicator)
    - `RESOLVED`: *تم التكفل والحل* (Emerald indicator)
  - Column header with stage title, item count badge, and color accent line.
  - Card elements displaying:
    - Title of follow-up (*عنوان المتابعة*)
    - Student name & class badge
    - Elapsed days / date badge
    - Stage transition buttons (Advance to next stage / Move back)
  - Integrated with `ControlPanel`'s `ViewSwitcher` so counselors can toggle between **List view** and **Pipeline view** (`?view=pipeline`).

---

## 3. Accessibility & Performance Guardrails
- **Accessibility:** Full RTL directionality, WCAG 2.1 AA color contrast, visible `:focus-visible` rings, dialog aria labelling (`aria-modal="true"`, `aria-labelledby`).
- **Performance:** Debounced search in CommandPalette (200ms) with zero layout thrashing; transitions use `transition-colors` / `transition-opacity` (strictly avoiding `transition-all` per Web Interface Guidelines).
- **Backend Zero Impact:** Uses existing API endpoints (`/students`, `/follow-ups`, `/interviews`).

---

## 4. Verification Plan
- Unit tests for `CommandPalette` (`command-palette.test.tsx`): Keyboard open, query typing, keyboard selection.
- Unit tests for `OdooRibbon` (`odoo-ribbon.test.tsx`): Correct variant styling and label rendering.
- Unit tests for `ActivitySchedulerDialog` (`activity-scheduler-dialog.test.tsx`): Form submit, validation, and callback.
- Unit tests for `KanbanPipeline` (`kanban-pipeline.test.tsx`): Multi-column rendering and stage change handlers.
- Full gate verification: `pnpm --filter @oriachad/web test`, `pnpm --filter @oriachad/web typecheck`, `pnpm --filter @oriachad/web lint`.
