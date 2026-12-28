import { z } from 'zod';
import { MESSAGES } from '@common/constants';
import { ITEM_KEYS, ITEM_STATUSES, LEAD_PAGE_LIMITS } from '../lead-page.constants';

const NEXT_ACTION_TYPES = ['call', 'message', 'email', 'task'] as const;
const title = (max: number) => z.string().trim().min(1).max(max);
const dateTime = z.iso.datetime({ offset: true });

/** Parts of the PATCH /leads/:id body that work a lead. */
export const nextActionSchema = z
  .strictObject({
    type: z.enum(NEXT_ACTION_TYPES),
    title: title(LEAD_PAGE_LIMITS.TITLE_MAX),
    dueAt: dateTime,
  })
  .nullable();

export const appointmentSchema = z.strictObject({
  startsAt: dateTime,
  purpose: title(LEAD_PAGE_LIMITS.PURPOSE_MAX),
});

export const appointmentStatusSchema = z.enum(['confirmed', 'no_show', 'cancelled']);

export const showroomSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('check_in') }),
  z.strictObject({
    action: z.literal('check_out'),
    hadTestDrive: z.boolean(),
    gotNumbers: z.boolean(),
    callBackAt: dateTime,
  }),
]);

export const requestedItemsSchema = z
  .array(z.strictObject({ documentType: z.enum(ITEM_KEYS), status: z.enum(ITEM_STATUSES) }))
  .min(1)
  .max(ITEM_KEYS.length)
  .refine((items) => new Set(items.map(({ documentType }) => documentType)).size === items.length, {
    message: MESSAGES.DETAIL.ITEM_TWICE,
  });
