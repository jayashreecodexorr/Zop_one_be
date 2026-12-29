import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { createNoteSchema, listNotesSchema, updateNoteSchema } from './dto/note.dto';

export type ListNotesDto = z.infer<typeof listNotesSchema>;
export type CreateNoteDto = z.infer<typeof createNoteSchema>;
export type UpdateNoteDto = z.infer<typeof updateNoteSchema>;

export type NoteRow = Prisma.LeadNoteGetPayload<object>;

/** A note of a record inside the record's own response, for example a finance note. */
export interface NoteItem {
  id: string;
  body: string;
  author: string;
  at: Date;
}

export interface LeadNote extends NoteItem {
  recordType: string;
  recordId: string | null;
  isPinned: boolean;
  /** Written by the user of the request; only those can be edited. */
  isMine: boolean;
  mentions: { id: string; name: string }[];
}

/** What a new note is about, checked by the caller. */
export interface NewNote {
  leadId: string;
  recordType: string;
  recordId: string;
  body: string;
  isPinned: boolean;
  mentionedUserIds: string[];
}
