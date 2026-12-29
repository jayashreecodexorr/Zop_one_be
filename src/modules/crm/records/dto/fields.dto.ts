import { z } from 'zod';
import { LIMITS, MESSAGES } from '@common/constants';
import { isPhone } from '@common/utils/phone.util';

/** Field types of the dictionary (page 2), shared by every record. An empty text is saved as null. */
const CENT = 0.01;
const RATE_STEP = 0.0001;
const PERCENT_MAX = 100;

export const money = z.number().min(0).max(LIMITS.MONEY_MAX).multipleOf(CENT);
export const percent = z.number().min(0).max(PERCENT_MAX).multipleOf(RATE_STEP);
export const day = z.iso.date().transform((value) => new Date(value));
export const pastDay = day.refine(
  (value) => value.getTime() < Date.now(),
  MESSAGES.DETAIL.DATE_PAST,
);
export const time = z.iso.datetime({ offset: true }).transform((value) => new Date(value));
export const count = (max: number) => z.number().int().min(0).max(max);

export const optionalText = (max: number = LIMITS.TEXT_MAX) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)
    .nullable();
export const longText = optionalText(LIMITS.LONG_TEXT_MAX);
export const requiredText = (max: number = LIMITS.TEXT_MAX) => z.string().trim().min(1).max(max);

export const phone = z
  .string()
  .trim()
  .max(LIMITS.PHONE_MAX)
  .refine((value) => !value || isPhone(value), MESSAGES.DETAIL.PHONE_INVALID)
  .transform((value) => value || null)
  .nullable();

/** Sent with a change to refuse it when someone else saved first; leave it out to save anyway. */
export const rowVersion = z.number().int().positive().optional();

export const hasChange = (body: object): boolean =>
  Object.keys(body).some((key) => key !== 'rowVersion');
