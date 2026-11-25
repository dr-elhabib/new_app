import { Injectable } from '@nestjs/common';
import {
  type CardStepKind,
  cardStepKindSchema,
  parseStepTarget,
  type StepCheck,
  type StepTarget,
  type Term,
} from '@oriachad/shared';
import type { OwnerScope } from '../access/scope';

export type NonCheckStepKind = Exclude<CardStepKind, 'CHECK'>;
export type StepCheckHandler = (scope: OwnerScope, params: { term?: Term }) => Promise<boolean>;
export type StepKindHandler = (
  scope: OwnerScope,
  step: { target: string | null },
) => Promise<boolean>;

export interface StepEvaluationResult {
  passed: boolean;
  sourceRef: string | null;
}

function buildSourceRef(parsed: StepTarget): string {
  switch (parsed.kind) {
    case 'CHECK':
      return parsed.term ? `${parsed.check}:${parsed.term}` : parsed.check;
    case 'OPEN_ANALYSIS':
      return parsed.term ? `${parsed.analysis}:${parsed.term}` : parsed.analysis;
    case 'SCREEN_LINK':
      return parsed.route;
    default:
      return parsed.text ?? parsed.kind;
  }
}

/**
 * In-process registry mapping `CHECK` keys and `CardStepKind`s to domain evaluators.
 * Hosted in `CommonModule` so feature modules register handlers without circular imports.
 */
@Injectable()
export class StepCheckRegistry {
  private readonly checks = new Map<StepCheck, StepCheckHandler>();
  private readonly kinds = new Map<NonCheckStepKind, StepKindHandler>();

  registerCheck(check: StepCheck, fn: StepCheckHandler): void {
    this.checks.set(check, fn);
  }

  registerKind(kind: NonCheckStepKind, fn: StepKindHandler): void {
    this.kinds.set(kind, fn);
  }

  async evaluate(
    scope: OwnerScope,
    step: { kind: string; target: string | null },
  ): Promise<StepEvaluationResult> {
    const kindResult = cardStepKindSchema.safeParse(step.kind);
    if (!kindResult.success) return { passed: false, sourceRef: null };

    const parsed = parseStepTarget(kindResult.data, step.target);
    if (!parsed) return { passed: false, sourceRef: null };

    const passed = await this.runHandler(scope, parsed, step.target);
    if (!passed) return { passed: false, sourceRef: null };

    return { passed: true, sourceRef: buildSourceRef(parsed) };
  }

  private async runHandler(
    scope: OwnerScope,
    parsed: StepTarget,
    rawTarget: string | null,
  ): Promise<boolean> {
    if (parsed.kind === 'CHECK') {
      const checkHandler = this.checks.get(parsed.check);
      if (!checkHandler) return false;
      return checkHandler(scope, { term: parsed.term });
    }

    const kindHandler = this.kinds.get(parsed.kind);
    if (!kindHandler) return false;
    return kindHandler(scope, { target: rawTarget });
  }
}
