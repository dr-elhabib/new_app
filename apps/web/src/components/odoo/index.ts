/**
 * Odoo Enterprise Component Library for Oriachad
 * Comprehensive 55-component specification
 */

// 1. Inputs (28 components)
export * from './inputs';

// 2. Layout (6 components)
export * from './layout';

// 3. Widgets (8 components)
export * from './widgets';

// 4. Views (3 components)
export * from './views';

// 5. Workflow (2 components)
export * from './workflow';

// 6. Root Core Components (8 components)
export {
  OdooSheet,
  type SheetStage,
  type OdooRibbonConfig,
  type SmartButton,
} from './OdooSheet';

export {
  OdooRibbon,
  type OdooRibbonProps,
  type OdooRibbonVariant,
} from './OdooRibbon';

export {
  Chatter,
  type ChatterProps,
  type ChatterActivity,
} from './Chatter';

export {
  ControlPanel,
  type ControlPanelProps,
  type BreadcrumbItem,
  type FilterItem,
  type OptionItem,
} from './ControlPanel';

export {
  ViewSwitcher,
  type ViewSwitcherProps,
  type OdooViewType,
} from './ViewSwitcher';

export {
  CommandPalette,
  type CommandPaletteProps,
} from './CommandPalette';

export {
  KanbanPipeline,
  type KanbanPipelineProps,
} from './KanbanPipeline';

export {
  ActivitySchedulerDialog,
  type ActivitySchedulerDialogProps,
  type ActivityType,
  type ScheduledActivityPayload,
  ACTIVITY_TYPE_LABELS,
  ACTIVITY_TYPE_OPTIONS,
} from './ActivitySchedulerDialog';
