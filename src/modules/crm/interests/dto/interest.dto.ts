import { z } from 'zod';
import { MESSAGES } from '@common/constants';
import { hasChange, longText, optionalText, rowVersion, time } from '../../records/dto/fields.dto';
import { DRIVE_STATUSES, INTEREST_LEVELS, INTEREST_STATUSES } from '../interests.constants';

const empty = { message: MESSAGES.DETAIL.UPDATE_EMPTY };

const interestFields = {
  isPrimary: z.boolean(),
  status: z.enum(INTEREST_STATUSES),
  interestLevel: z.enum(INTEREST_LEVELS).nullable(),
  inquiryId: z.uuid().nullable(),
  feedback: longText,
  endReason: optionalText(),
};
export const createInterestSchema = z.strictObject({
  inventoryVehicleId: z.uuid(),
  isPrimary: z.boolean().default(false),
  interestLevel: interestFields.interestLevel.default(null),
  inquiryId: interestFields.inquiryId.default(null),
  feedback: interestFields.feedback.default(null),
});
export const updateInterestSchema = z
  .strictObject({ ...interestFields, rowVersion })
  .partial()
  .refine(hasChange, empty);

const driveFields = {
  appointmentId: z.uuid().nullable(),
  scheduledAt: time.nullable(),
  startedAt: time.nullable(),
  completedAt: time.nullable(),
  employeeId: z.uuid(),
  feedback: longText,
};
export const createDriveSchema = z.strictObject({
  ...z.strictObject(driveFields).partial().shape,
  status: z.enum(DRIVE_STATUSES).default('booked'),
});
export const updateDriveSchema = z
  .strictObject({ ...driveFields, status: z.enum(DRIVE_STATUSES), rowVersion })
  .partial()
  .refine(hasChange, empty);
