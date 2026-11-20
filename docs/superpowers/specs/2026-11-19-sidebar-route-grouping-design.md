# Sidebar Route Grouping & Origin Project Names Design

## 1. Intent & Context
The user requested grouping the sidebar navigation routes (specifically data routes like `students`, `classes`, `grades`, `professors`) and using the group names from the original `oriachad` project.
After reviewing the origin project's `routeConfig.tsx`, the primary group containing these four routes was titled **"تسجيل بيانات"** (`recordingdata`), along with other groups such as **"المتابعة و الإرشاد"** (`followupguidance`), **"مخرجات النشاطات"** (`cards`), and **"التقارير"** (`reports`).

The user selected the **Recommended Approach**: Collapsible accordion groups for the sidebar navigation matching the original project's architecture and terminology.

## 2. Approaches Considered

### Approach 1: Static Headers Only
- Keep all navigation items statically rendered in a vertical list, only updating the section header text in `packages/shared/src/menu.ts`.
- **Trade-off**: Simple to implement, but when many modules are available, the sidebar becomes excessively tall and cluttered, unlike the organized collapsible navigation in the origin project.

### Approach 2: Interactive Collapsible Grouping (Selected)
- Use origin project naming for groups in `packages/shared/src/menu.ts`:
  - `school` -> **"تسجيل بيانات"** (contains: `classes`, `students`, `professors`, `grades`, etc.)
  - `casework` -> **"المتابعة والإرشاد"** (contains: `interviews`, `follow-ups`, `groups`, `catalogue`, etc.)
  - `planning` -> **"التخطيط والمتابعة"** (contains: `program`, `journal`)
  - `admin` -> **"الإدارة والإعدادات"**
  - `support` -> **"الدعم والمساعدة"**
  - `main` -> **"الرئيسية"**
- Implement interactive collapsible sections in `Sidebar.tsx`:
  - Each group header acts as a collapsible toggle with a `ChevronDown` / `ChevronLeft` indicator.
  - Automatically expand groups that contain the currently active route (`pathname`).
  - Accessible keyboard navigation and proper `aria-expanded` attributes.
  - Single items without grouping (e.g. `الرئيسية`) render cleanly as top-level links.
- Enhance `SlimSidebar.tsx`:
  - When expanded (`w-56`), support grouped/collapsible navigation.
  - When collapsed (`w-16`), organize items with subtle group dividers to preserve orientation.
- **Trade-off**: Clean, modern, highly organized, and preserves the familiar workflow from the original `oriachad` application.

## 3. Scope of Changes

1. **`packages/shared/src/menu.ts`**:
   - Update `MENU_GROUP_LABELS` with origin names:
     - `school`: 'تسجيل بيانات'
     - `casework`: 'المتابعة والإرشاد'
     - `planning`: 'التخطيط والمتابعة'
     - `admin`: 'الإدارة'
     - `support`: 'الدعم'
     - `main`: 'الرئيسية'
   - Verify all routes like `students`, `classes`, `professors`, `grades` map to `school` (`تسجيل بيانات`).

2. **`apps/web/src/components/shell/sidebar.tsx`**:
   - Add collapsible state per group (`expandedGroups: Record<string, boolean>`).
   - Auto-open group when `pathname` matches any child item.
   - Smooth expand/collapse transition with accessible ARIA attributes.
   - For `main` (like `الرئيسية`), render directly as a link without an accordion wrapper if it has only one item.

3. **`apps/web/src/components/shell/SlimSidebar.tsx`**:
   - When rail is expanded (`w-56`), display the collapsible group headers and grouped items.
   - When rail is collapsed (`w-16`), render icons cleanly with visual group dividers separating sections.

4. **Tests**:
   - `packages/shared/src/menu.test.ts`: Verify group names and assignments.
   - `apps/web/src/components/shell/sidebar.test.tsx`: Test expand/collapse toggle, active state auto-expansion, and accessibility attributes.
   - `apps/web/src/components/shell/slim-sidebar.test.tsx`: Test expanded grouped rendering and collapsed view.
