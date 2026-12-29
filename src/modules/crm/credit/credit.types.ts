import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { NoteItem } from '../notes/notes.types';
import type { Stamp, StoredFile } from '../records/records.types';
import type { createApplicantSchema, updateApplicantSchema } from './dto/applicant.dto';
import type {
  createLenderSchema,
  creditDocumentSchema,
  financeNoteSchema,
  listLendersSchema,
  revealSchema,
  updateCreditSchema,
  updateLenderSchema,
} from './dto/credit.dto';

export type UpdateCreditDto = z.infer<typeof updateCreditSchema>;
export type CreateApplicantDto = z.infer<typeof createApplicantSchema>;
export type UpdateApplicantDto = z.infer<typeof updateApplicantSchema>;
export type RevealDto = z.infer<typeof revealSchema>;
export type FinanceNoteDto = z.infer<typeof financeNoteSchema>;
export type CreditDocumentDto = z.infer<typeof creditDocumentSchema>;
export type ListLendersDto = z.infer<typeof listLendersSchema>;
export type CreateLenderDto = z.infer<typeof createLenderSchema>;
export type UpdateLenderDto = z.infer<typeof updateLenderSchema>;

export const APPLICATION_INCLUDE = {
  lender: { select: { name: true } },
  applicants: {
    include: {
      addresses: { orderBy: { position: 'asc' } },
      employment: { orderBy: { position: 'asc' } },
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  },
} satisfies Prisma.CreditApplicationInclude;

export type ApplicationRow = Prisma.CreditApplicationGetPayload<{
  include: typeof APPLICATION_INCLUDE;
}>;
export type ApplicantRow = ApplicationRow['applicants'][number];
export type LenderRow = Prisma.LenderGetPayload<object>;

export const LENDER_SELECT = { id: true, name: true, isActive: true } satisfies Prisma.LenderSelect;
export type Lender = Prisma.LenderGetPayload<{ select: typeof LENDER_SELECT }>;

/** The columns the decision rules look at, after a change is laid over the saved row. */
export type CreditState = Pick<
  Prisma.CreditApplicationUncheckedCreateInput,
  'decisionNotes' | 'lenderId' | 'paymentFrequency'
> & {
  status: string;
  conditions: string[];
  decisionDate: Date | null;
  approvalExpiry: Date | null;
  hasAmount: boolean;
  hasPayment: boolean;
  hasDownPayment: boolean;
};

export type ApplicantState = Pick<
  ApplicantRow,
  | 'role'
  | 'relationship'
  | 'otherIncomeDescription'
  | 'licenceNumber'
  | 'licenceExpiry'
  | 'consentStatus'
  | 'consentEvidenceId'
  | 'equifaxScore'
  | 'transunionScore'
  | 'reportDate'
> & { hasOtherIncome: boolean };

/** Applicant columns ready to save: private values encrypted, lists apart. */
export type ApplicantData = Omit<
  Prisma.ApplicantUncheckedUpdateInput,
  'addresses' | 'employment' | 'id'
>;

export interface ApplicantChange {
  data: ApplicantData;
  addresses?: UpdateApplicantDto['addresses'];
  employment?: UpdateApplicantDto['employment'];
}

/** Who saves, and the application it is on. */
export interface CreditTarget {
  leadId: string;
  applicationId: string;
  stamp: Stamp;
}

export type DownPaymentStatus = 'unknown' | 'not_required' | 'pending' | 'partial' | 'complete';

/** What is shown next to the saved columns. */
export interface CreditExtras {
  received: number;
  updatedBy: string;
  documents: StoredFile[];
  notes: NoteItem[];
  canSeeCredit: boolean;
}

export interface RevealedValue {
  value: string;
}
