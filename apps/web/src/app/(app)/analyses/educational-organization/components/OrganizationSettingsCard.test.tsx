import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  organizationFixtureMiddle,
  organizationFixtureSecondary,
  organizationSettingsBodySchema,
  resolveDefaults,
} from '@oriachad/shared';
import { OrganizationSettingsCard } from './OrganizationSettingsCard';

describe('OrganizationSettingsCard', () => {
  it('default shows grey with «من الأقسام»; typing marks «يدوي»; «رجوع للافتراضي» sends null', () => {
    const input = organizationFixtureMiddle();
    const body = organizationSettingsBodySchema.parse({ general: {} });
    const defaults = resolveDefaults({ ...input, settings: body });
    const onSave = vi.fn().mockResolvedValue(true);

    render(
      <OrganizationSettingsCard
        settings={{ body, version: 1, updatedAt: null }}
        rows={input.rows}
        defaults={defaults}
        schoolType="MIDDLE"
        readOnly={false}
        defaultOpen
        initialSection="groups"
        onSave={onSave}
      />,
    );

    expect(screen.getAllByText('من الأقسام').length).toBeGreaterThan(0);

    const approvedInput = screen.getByLabelText('الأفواج المعتمدة — الأولى متوسط');
    fireEvent.change(approvedInput, { target: { value: '5' } });
    expect(screen.getAllByText('يدوي').length).toBeGreaterThan(0);

    const resetBtn = screen.getAllByRole('button', { name: 'رجوع للافتراضي' })[0]!;
    fireEvent.click(resetBtn);

    fireEvent.click(screen.getByRole('button', { name: /حفظ الإعدادات/ }));
    expect(onSave).toHaveBeenCalled();
    const savedBody = onSave.mock.calls[0]![0];
    expect(savedBody.rows['1AM||']?.approvedGroups ?? null).toBeNull();
  });

  it('flows indicator shows «95٪ ✗» until the source totals 100', () => {
    const input = organizationFixtureSecondary();
    const body = organizationSettingsBodySchema.parse({
      general: {},
      flows: {
        '1AS|ST|': {
          '2AS|SE|': 50,
          '2AS|M|': 20,
          '2AS|GE|': 10,
          '2AS|TM|ENG_CIV': 10,
          '2AS|TM|ENG_ELEC': 5,
        },
      },
    });
    const defaults = resolveDefaults({ ...input, settings: body });

    render(
      <OrganizationSettingsCard
        settings={{ body, version: 1, updatedAt: null }}
        rows={input.rows}
        defaults={defaults}
        schoolType="SECONDARY"
        readOnly={false}
        defaultOpen
        initialSection="flows"
        onSave={vi.fn()}
      />,
    );

    expect(screen.getByText(/95٪ ✗/)).toBeInTheDocument();
  });

  it('feeder row with toST + toL > expectedPass shows field error and does not submit', () => {
    const input = organizationFixtureSecondary();
    const body = {
      general: {
        defaultMaxPerGroup: 40,
        minGroupSize: 20,
        overcrowdingTolerance: 0,
        rooms: null,
      },
      rows: {},
      extraRows: [],
      flows: {},
      feeders: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          nameAr: 'متوسطة الأمل',
          registered: 100,
          expectedPass: 80,
          enrolHerePct: null,
          toST: 50,
          toL: 40,
        },
      ],
    };
    const onSave = vi.fn();

    render(
      <OrganizationSettingsCard
        settings={{ body, version: 1, updatedAt: null }}
        rows={input.rows}
        defaults={resolveDefaults({ ...input, settings: organizationSettingsBodySchema.parse({ general: {} }) })}
        schoolType="SECONDARY"
        readOnly={false}
        defaultOpen
        initialSection="feeders"
        onSave={onSave}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /حفظ الإعدادات/ }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('closed target row with non-zero flow stays editable so user can zero it out', () => {
    const input = organizationFixtureSecondary();
    const body = organizationSettingsBodySchema.parse({
      general: {},
      rows: {
        '2AS|M|': {
          open: false,
          admissionAverage: 10,
          maxAge: 18,
          maxRepeats: 1,
          expectedExamPassRate: null,
          maxPerGroup: null,
          approvedGroups: null,
          expectedIncoming: null,
          expectedOutgoing: null,
        },
      },
      flows: {
        '1AS|ST|': {
          '2AS|SE|': 80,
          '2AS|M|': 20,
        },
      },
    });
    const defaults = resolveDefaults({ ...input, settings: body });

    render(
      <OrganizationSettingsCard
        settings={{ body, version: 1, updatedAt: null }}
        rows={input.rows}
        defaults={defaults}
        schoolType="SECONDARY"
        readOnly={false}
        defaultOpen
        initialSection="flows"
        onSave={vi.fn()}
      />,
    );

    expect(screen.getByText('شعبة مغلقة — يجب تصفير النسبة')).toBeInTheDocument();
    const closedFlowInput = screen.getByLabelText(/جذع مشترك علوم وتكنولوجيا -> رياضيات/);
    expect(closedFlowInput).not.toBeDisabled();
  });

  it('updates active section when initialSection prop changes', () => {
    const input = organizationFixtureSecondary();
    const body = organizationSettingsBodySchema.parse({ general: {} });
    const defaults = resolveDefaults({ ...input, settings: body });

    const { rerender } = render(
      <OrganizationSettingsCard
        settings={{ body, version: 1, updatedAt: null }}
        rows={input.rows}
        defaults={defaults}
        schoolType="SECONDARY"
        readOnly={false}
        defaultOpen
        initialSection="rules"
        onSave={vi.fn()}
      />,
    );

    expect(screen.getAllByText('معدل الانتقال (/20)').length).toBeGreaterThan(0);

    rerender(
      <OrganizationSettingsCard
        settings={{ body, version: 1, updatedAt: null }}
        rows={input.rows}
        defaults={defaults}
        schoolType="SECONDARY"
        readOnly={false}
        defaultOpen
        initialSection="flows"
        onSave={vi.fn()}
      />,
    );

    expect(screen.getAllByText(/المجموع/).length).toBeGreaterThan(0);
  });
});
