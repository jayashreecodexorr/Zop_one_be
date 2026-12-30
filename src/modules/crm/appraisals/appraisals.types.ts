import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { NoteItem } from '../notes/notes.types';
import type { StoredFile } from '../records/records.types';
import type {
  appraisalDocumentSchema,
  appraisalNoteSchema,
  appraisalPhotoSchema,
  createAppraisalSchema,
  createOfferSchema,
  updateAppraisalSchema,
  updateOfferSchema,
} from './dto/appraisal.dto';

export type CreateAppraisalDto = z.infer<typeof createAppraisalSchema>;
export type UpdateAppraisalDto = z.infer<typeof updateAppraisalSchema>;
export type LienDto = NonNullable<UpdateAppraisalDto['liens']>[number];
export type CreateOfferDto = z.infer<typeof createOfferSchema>;
export type UpdateOfferDto = z.infer<typeof updateOfferSchema>;
export type AppraisalPhotoDto = z.infer<typeof appraisalPhotoSchema>;
export type AppraisalDocumentDto = z.infer<typeof appraisalDocumentSchema>;
export type AppraisalNoteDto = z.infer<typeof appraisalNoteSchema>;

export const APPRAISAL_INCLUDE = {
  lead: { select: { customerId: true } },
  liens: { orderBy: { position: 'asc' } },
  offers: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
  photos: { orderBy: [{ position: 'asc' }, { createdAt: 'asc' }] },
} satisfies Prisma.AppraisalInclude;

export type AppraisalRow = Prisma.AppraisalGetPayload<{ include: typeof APPRAISAL_INCLUDE }>;
export type LienRow = AppraisalRow['liens'][number];
export type OfferRow = AppraisalRow['offers'][number];

/** A lien row as the payoff total needs it, saved or just sent. */
export interface LienPayoff {
  verificationStatus: string;
  payoffAmount: number | null;
  payoffValidUntil: Date | null;
}

export interface AppraisalMoney {
  acceptedValue: number | null;
  /** Null while a payoff is not verified or its statement is expired. */
  totalPayoff: number | null;
  netEquity: number | null;
}

/** Files, notes and names shown on the appraisals, read once for all of them. */
export interface AppraisalLookups {
  files: StoredFile[];
  notes: Map<string, NoteItem[]>;
  nameOf: (id: string | null) => string;
}

export interface LogText {
  eventCode: string;
  summary: string;
  recordType?: string;
  recordId?: string;
  changes?: Prisma.InputJsonObject;
}

/** What an appraised vehicle needs. */
export type AppraisedFields = Pick<
  AppraisalRow,
  'year' | 'make' | 'model' | 'odometerKm' | 'appraiserId' | 'appraisalDate'
>;
