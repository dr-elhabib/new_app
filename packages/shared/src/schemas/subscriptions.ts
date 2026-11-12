import { z } from 'zod';

export const SubscriptionPlan = {
  TRIAL: 'TRIAL',
  ANNUAL: 'ANNUAL',
} as const;
export type SubscriptionPlan = (typeof SubscriptionPlan)[keyof typeof SubscriptionPlan];

export const SubscriptionState = {
  ACTIVE: 'ACTIVE',
  EXPIRING: 'EXPIRING',
  EXPIRED: 'EXPIRED',
} as const;
export type SubscriptionState = (typeof SubscriptionState)[keyof typeof SubscriptionState];

export interface SubscriptionView {
  plan: SubscriptionPlan;
  endsOn: string;
  state: SubscriptionState;
  daysLeft: number;
}

export const createSubscriptionSchema = z.object({
  userId: z.number().int().positive(),
  plan: z.enum(['TRIAL', 'ANNUAL']),
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type CreateSubscriptionInput = z.infer<typeof createSubscriptionSchema>;

