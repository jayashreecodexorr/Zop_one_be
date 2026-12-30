import { z } from 'zod';
import { MESSAGES } from '@common/constants';
import { optionCode } from '../../lead-options/dto/lead-options.dto';
import { day } from '../../records/dto/fields.dto';
import { APPOINTMENT_TYPES } from '../../schedule/schedule.constants';
import { ITEM_STATUSES, LEAD_PAGE_LIMITS } from '../lead-page.constants';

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

/** Without a purpose it is the name of the type; without a type the purpose tells it. */
export const appointmentSchema = z
  .strictObject({
    startsAt: dateTime,
    appointmentType: z.enum(APPOINTMENT_TYPES).optional(),
    purpose: title(LEAD_PAGE_LIMITS.PURPOSE_MAX).optional(),
    hostId: z.uuid().optional(),
    endsAt: dateTime.nullable().optional(),
  })
  .refine(({ appointmentType, purpose }) => appointmentType ?? purpose, {
    message: MESSAGES.DETAIL.APPOINTMENT_TYPE,
    path: ['appointmentType'],
  })
  .refine(({ startsAt, endsAt }) => !endsAt || new Date(endsAt) > new Date(startsAt), {
    message: MESSAGES.DETAIL.END_BEFORE_START,
    path: ['endsAt'],
  });

/** A step the dealership added to its journey, ticked by hand. */
export const journeyStepSchema = z.strictObject({ code: optionCode, isDone: z.boolean() });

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
  .array(
    z.strictObject({
      documentType: optionCode,
      status: z.enum(ITEM_STATUSES),
      dueOn: day.nullable().optional(),
    }),
  )
  .min(1)
  .max(LEAD_PAGE_LIMITS.ITEMS_MAX)
  .refine((items) => new Set(items.map(({ documentType }) => documentType)).size === items.length, {
    message: MESSAGES.DETAIL.ITEM_TWICE,
  });
