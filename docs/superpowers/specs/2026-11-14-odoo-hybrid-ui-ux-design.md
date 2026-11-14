# Design Document: Hybrid Odoo 17/18 UI/UX System for Oriachad 2

**Date:** 2026-11-14  
**Status:** Approved Architectural Design  
**Target:** `apps/web` (Next.js App Router, Tailwind CSS, RTL)

---

## 1. Intent and Why

Oriachad 2 is a specialized educational management platform for Algerian school guidance and orientation advisers (*مستشارو التوجيه والإرشاد المدرسي والمهني*). Counselors manage hundreds of students, class allocations, multi-trimester grade sheets, confidential psychological and behavioral casework, and official Ministry administrative files.

Today's UI functions like an early-stage SaaS dashboard with a wide vertical sidebar and static tables. Counselors lose valuable horizontal screen width on laptops/tablets and lack rapid data-filtering, grouping, and workflow progression tools.

By adapting modern Odoo (v17/v18) UI/UX paradigms into a **Hybrid Odoo-Oriachad** model:
- Counselors gain the density, speed, and clarity of an enterprise ERP (instant facet filtering, grouping, Kanban/List switching).
- High-stakes student records and casework files adopt Odoo's elevated **Document Sheet** paradigm with statusbar workflow ribbons, pinned smart stat counters, and confidential activity timelines (Chatter).
- Daily school module navigation remains frictionless via a slim 64px collapsible icon rail.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
1. **Hybrid Shell Architecture**: Replace the wide, static sidebar with a compact 64px collapsible icon rail (`SlimSidebar`) with hover tooltips and group popovers, reclaiming ~180px of horizontal workspace.
2. **Unified ControlPanel**: Build a reusable top bar (`ControlPanel`) providing:
   - Dynamic Arabic breadcrumbs (e.g. `التلاميذ / 4 متوسط 1 / بن يحيى أمين`).
   - Unified Search Box with multi-facet chips (`فلاتر: معيدون ✕`, `تجميع: حسب الشعبة ✕`, `المفضلة`).
   - Action button groups (`+ جديد`, `تصدير`, `إجراءات`).
   - 3-Way View Switcher: List (جدول), Kanban (بطاقات), and Form (استمارة).
   - Integrated top Systray: Notification bell, Help button, Academic Year switcher, and User profile.
3. **Elevated Document Sheet (`OdooSheet`)**: Standardize student files, casework, and technical cards into an elevated sheet layout featuring:
   - Pluggable header ribbon: Statusbar chevrons for sequential workflows (`مجدولة` ← `قيد المعالجة` ← `مكتملة`) or status badges with action buttons for administrative entities (`نشط | محول | مشطوب`).
   - Pinned Smart Stat Buttons (e.g. `5 مقابلات`, `بطاقة فنية`, `كشف النقاط`) linking directly to child records and reports.
   - Horizontal notebook tabs with keyboard navigation (`المعلومات الشخصية`, `المسار الدراسي`, `الملاحظات النفسية`).
4. **Side Chatter Timeline (`Chatter`)**: Provide an activity feed next to documents for counselor session notes, system audit logs, and scheduled follow-ups (`استدعاء ولي أمر`).
5. **Modern Odoo Enterprise Visual System**: Update design tokens (colors, borders, typography, shadows) to reflect modern Odoo 17/18 aesthetics (refined slate/amethyst tones, soft borders, crisp tabular numbers, high Arabic contrast).
6. **Core Page Migration**: Migrate the primary high-traffic modules:
   - Students list & student profile (`/students`, `/students/[id]`)
   - Casework sessions (`/casework/interviews`, `/casework/interviews/[id]`, `/casework/follow-ups`)
   - Main dashboard (`/`)

### Non-Goals
- Modifying backend API endpoints (`apps/api`) or altering database schemas.
- Building a complex declarative XML-like view engine or generic ORM in the frontend.
- Altering the official Algerian Ministry PDF print engine (`packages/shared/src/print/`).

### Anti-Goals
- **Information Overload**: Do not clutter the screen with enterprise bloat (e.g., unnecessary CRM pipelines, raw SQL filters, or complex accounting widgets). Every tool must map to counselor terminology.
- **Breaking Accessibility**: Maintain strict WCAG 2.1 AA compliance, full RTL directionality, visible focus rings, and proper keyboard navigation (`aria-expanded`, `aria-selected`, `aria-live`).
- **Heavy Layout Shifts**: View switching between List and Kanban must be instantaneous client-side state without full-page reloads.

---

## 3. Approaches Considered

### Approach 1: Dedicated Odoo Primitives Library (Selected)
Build standalone, composable React primitives in `apps/web/src/components/odoo/`:
- `ControlPanel.tsx` (breadcrumbs, search facets, action buttons, view switchers, systray)
- `ViewSwitcher.tsx` (toggle between table and kanban cards)
- `OdooSheet.tsx` (document sheet, statusbar ribbons, smart buttons, notebook tabs)
- `Chatter.tsx` (activity timeline, counselor confidential notes, follow-up scheduling)
- `SlimSidebar.tsx` (64px icon rail with popover expansion)

*Why selected:* Gives high fidelity to Odoo 17/18 ergonomics while integrating directly into Next.js App Router and existing Zod/React hooks with zero risk of breaking API integration.

### Approach 2: Schema-Driven Generic View Engine (Rejected)
Create an abstract `<OdooModelView model="students" />` engine where views are defined entirely through JSON/TypeScript configuration descriptors.
*Why rejected:* Excessively rigid and difficult to customize for Algeria-specific school requirements (e.g. trimester grade grids, subject coefficients, Ministry print forms). Adds high architectural complexity for minimal benefit.

### Approach 3: Visual Skin & CSS Overhaul Only (Rejected)
Reskin buttons, borders, and sidebar with Odoo color tokens without adding the ControlPanel, View Switcher, or Document Sheet statusbars.
*Why rejected:* Superficial; fails the user's explicit request to clone Odoo UI/UX in detail. Leaves counselors with the same static prototype workflow.

---

## 4. Architectural & Component Specification

### 4.1. Navigation & Shell Layout (RTL)

```
+-----------------------------------------------------------------------------------------+----+
|  [العام: 2024/2025] [🔔] [👤]   [🔍 ابحث...] [فلاتر ▼]   التلاميذ / 4 متوسط 1 / أمين  | 🎓 |
|  [📇 كانبان] [📋 قائمة]                                  [+ تلميذ جديد] [إجراءات ▼]     | 👥 |
+-----------------------------------------------------------------------------------------+ 🏫 |
|  +-------------------------------------------------------------+ +--------------------+ | 📋 |
|  | [نشط]                     [نقل] [شطب] [طباعة الملف]          | | سجل المتابعة       | | 📑 |
|  |                                                             | | (Chatter)          | | 📊 |
|  |  [كشف النقاط]     [بطاقة التوجيه]     [5 مقابلات] (Smart)   | | 14 نوفمبر 10:30     | | ⚙️ |
|  |  ---------------------------------------------------------  | | مقابلة فردية حول   | |    |
|  |  التلميذ: بن يحيى أمين         القسم: 4 متوسط 1              | | الرغبة في التوجيه  | |    |
|  |  تاريخ الميلاد: 2009/03/15      رقم التسجيل: 2024-0412        | |                    | |    |
|  |  ---------------------------------------------------------  | | [+ حجز مقابلة]     | |    |
|  |  [المسار الدراسي] [المعلومات العامة] [الملاحظات النفسية]    | | [+ استدعاء ولي]    | |    |
|  |                                                             | |                    | |    |
|  |  (محتوى التبويب المختار)                                    | |                    | |    |
|  +-------------------------------------------------------------+ +--------------------+ |    |
+-----------------------------------------------------------------------------------------+----+
```

### 4.2. Core Components

1. **`SlimSidebar` (`apps/web/src/components/shell/SlimSidebar.tsx`)**:
   - Fixed width of `w-16` (64px) on desktop, sticky on the right (RTL).
   - Icons centered with active indicator pill.
   - Tooltip on hover displaying the module Arabic label (`TooltipProvider`).
   - Drawer fallback on mobile (`< 768px`).

2. **`ControlPanel` (`apps/web/src/components/odoo/ControlPanel.tsx`)**:
   - `breadcrumbs`: Array of `{ label: string, href?: string }`.
   - `search`: Input with debounced query callback, autocomplete suggestions, and active facet tags.
   - `filters`: Dropdown menu of predefined boolean filters (e.g. *معيد*, *حالات خاصة*, *مستوى دراسي متعثر*).
   - `groupBy`: Dropdown menu of fields to group records by (e.g. *حسب القسم*, *حسب الشعبة*, *حسب الجنس*).
   - `actions`: Primary CTA button (`+ جديد`) + secondary options dropdown (`تصدير Excel`, `طباعة مجمعة`).
   - `viewSwitcher`: Controlled active view state (`'list' | 'kanban'`).
   - `systray`: Integrates `NotificationBell`, `HelpButton`, `YearSelector`, and User Profile avatar dropdown seamlessly into the top bar.

3. **`OdooSheet` (`apps/web/src/components/odoo/OdooSheet.tsx`)**:
   - Elevated document sheet container (`bg-card rounded-lg border border-border shadow-sm p-6`).
   - **Pluggable Header Ribbon**:
     - *Sequential Workflows (e.g. Interviews/Follow-ups)*: Interactive statusbar chevrons showing progress (`مجدولة` ← `قيد المعالجة` ← `مكتملة`).
     - *Administrative Records (e.g. Students)*: Status badge (`نشط | محول | مشطوب`) paired with contextual transactional action buttons (`نقل تلميذ`, `شطب`).
   - **Smart Buttons Bar**: Pinned flex container on top with icon, count/label, and link to child views.
   - **Notebook Tabs**: Accessible tabs with keyboard arrow support, rendering sub-panels without page navigation.

4. **`Chatter` (`apps/web/src/components/odoo/Chatter.tsx`)**:
   - Collapsible side panel (`w-80` on wide screens, stacked below sheet on medium/small screens).
   - Dynamic composite timeline: On student profiles, aggregates the student's casework history and interview records chronologically with quick action buttons (`حجز مقابلة جديدة`, `استدعاء ولي الأمر`). On follow-ups, binds directly to `/follow-ups/:id/timeline`.

---

## 5. Architectural Clarifications (Builder Check Decisions)

* **Chatter Persistence & Data Source**: Since backend modifications are out of scope, `Chatter` operates as a composite timeline. On `/students/[id]`, it queries existing endpoints (`/interviews?studentId=...`) to construct an activity stream, with quick-action links to create new sessions. On `/casework/follow-ups/[id]`, it consumes the existing `/follow-ups/:id/timeline` API.
* **Statusbar Chevrons**: `OdooSheet` supports two header modes: a linear chevron pipeline for entities with sequential stages (interviews, follow-up protocols), and a status-badge + action-buttons ribbon for administrative lifecycle entities (students).
* **Smart Stat Buttons**: On `/students/[id]`, stat buttons display linked interviews count (via `/interviews?studentId=...`) and direct jump links to the student's academic grade matrix and orientation card, avoiding un-indexed multi-endpoint aggregation.
* **Routing Scope**: Preserves existing routes (`/students`, `/students/[id]`, `/casework/interviews`, `/casework/follow-ups`) without requiring schema or route refactoring.
* **Global Shell Integration**: The top `ControlPanel` integrates the Systray (`YearSelector`, `NotificationBell`, user menu) in its leading corner (left in RTL), keeping the header unified in a single 2-row sticky unit.
* **View Switcher Navigation**: On collection routes (`/students`, `/casework/interviews`), the switcher toggles between **List** and **Kanban** in client state. Clicking any record transitions via standard Next.js App Router navigation to the **Form** sheet at `/[entity]/[id]`, where breadcrumbs provide instant 1-click return to the previous view.

---

## 6. Visual Design & Design Tokens

Update `tailwind.config.ts` and `apps/web/src/app/globals.css`:
- **Palette**: Modern Odoo 17/18 palette tailored for Arabic legibility:
  - Deep Amethyst / Slate Primary: `hsl(280, 25%, 28%)` (#503649) and slate tones.
  - Secondary / Accent: Soft mauve / slate-100 backgrounds for active pills.
  - Status Chevrons:
    - Active Stage: `bg-primary text-primary-foreground` with CSS chevron arrow pseudo-elements.
    - Completed Stage: `bg-muted text-muted-foreground`.
    - Future Stage: `bg-card text-muted-foreground border-border`.
- **Card & Sheet**:
  - Border radius: `rounded-lg` (8px), crisp 1px borders (`border-slate-200`).
  - Elevated sheet shadow: `shadow-sm hover:shadow transition-shadow`.
- **Typography**:
  - `font-sans`: IBM Plex Sans Arabic for UI, tables, and data fields.
  - `font-display`: Cairo for headers, titles, and statusbars.
  - Numerals: `tabular-nums` for all student IDs, averages, counts, and dates.

---

## 7. What Is Left to the Builder

- The internal implementation details and state hooks for search facet combination (`FilterContext` / `useUrlParams`).
- Unit tests for `ControlPanel`, `OdooSheet`, `ViewSwitcher`, and `SlimSidebar`.
- Step-by-step migration execution starting with the layout shell, followed by `/students`, `/casework`, and `/`.
