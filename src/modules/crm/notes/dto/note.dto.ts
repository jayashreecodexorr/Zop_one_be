import { z } from 'zod';
import { MESSAGES } from '@common/constants';
import { hasChange, requiredText } from '../../records/dto/fields.dto';
import { NOTE_LIMITS, NOTE_RECORDS } from '../notes.constants';

export const listNotesSchema = z.object({
  recordType: z.enum(NOTE_RECORDS).optional(),
  recordId: z.uuid().optional(),
});

const noteFields = z.strictObject({
  body: requiredText(NOTE_LIMITS.BODY_MAX),
  isPinned: z.boolean(),
  mentionedUserIds: z.array(z.uuid()).max(NOTE_LIMITS.MENTIONS_MAX),
});

/** record_id is not needed for a note on the lead itself. */
export const createNoteSchema = noteFields.extend({
  recordType: z.enum(NOTE_RECORDS).default('lead'),
  recordId: z.uuid().optional(),
  isPinned: z.boolean().default(false),
  mentionedUserIds: noteFields.shape.mentionedUserIds.default([]),
});

export const updateNoteSchema = noteFields
  .partial()
  .refine(hasChange, { message: MESSAGES.DETAIL.UPDATE_EMPTY });
