import { z } from 'zod';
import { MESSAGES } from '@common/constants';
import {
  count,
  hasChange,
  longText,
  optionalText,
  requiredText,
  rowVersion,
  time,
} from '../../records/dto/fields.dto';
import {
  CALL_RESULTS,
  CHANNELS,
  COMMUNICATION_LIMITS,
  DELIVERY_STATUSES,
  DIRECTIONS,
} from '../communications.constants';

export const listCommunicationsSchema = z.object({ channel: z.enum(CHANNELS).optional() });

/** attachments are files uploaded to the lead first; they move to the message. */
export const createCommunicationSchema = z
  .strictObject({
    channel: z.enum(CHANNELS),
    direction: z.enum(DIRECTIONS),
    providerMessageId: optionalText().default(null),
    occurredAt: time.default(() => new Date()),
    senderId: z.uuid().optional(),
    /** The phone or email of the customer when it is left out. */
    endpoint: requiredText().optional(),
    subject: optionalText().default(null),
    body: longText.default(null),
    deliveryStatus: z.enum(DELIVERY_STATUSES).nullable().default(null),
    attachments: z.array(z.uuid()).max(COMMUNICATION_LIMITS.FILES_MAX).default([]),
    callResult: z.enum(CALL_RESULTS).nullable().default(null),
    durationSeconds: count(COMMUNICATION_LIMITS.DURATION_MAX).nullable().default(null),
  })
  .refine(({ channel, body, attachments }) => channel === 'call' || body || attachments.length, {
    message: MESSAGES.DETAIL.MESSAGE_EMPTY,
    path: ['body'],
  })
  .refine(({ channel, callResult }) => channel !== 'call' || callResult, {
    message: MESSAGES.DETAIL.CALL_RESULT,
    path: ['callResult'],
  });

export const updateCommunicationSchema = z
  .strictObject({
    deliveryStatus: z.enum(DELIVERY_STATUSES),
    callResult: z.enum(CALL_RESULTS),
    durationSeconds: count(COMMUNICATION_LIMITS.DURATION_MAX),
    recordingId: z.uuid().nullable(),
    rowVersion,
  })
  .partial()
  .refine(hasChange, { message: MESSAGES.DETAIL.UPDATE_EMPTY });
