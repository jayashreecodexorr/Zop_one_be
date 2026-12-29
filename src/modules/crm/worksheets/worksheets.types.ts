import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { LeadRef, Stamp } from '../records/records.types';
import type {
  convertSchema,
  createTaxProfileSchema,
  createWorksheetSchema,
  listTaxProfilesSchema,
  updateTaxProfileSchema,
  updateVersionSchema,
  versionStatusSchema,
} from './dto/worksheet.dto';
import type { FREQUENCIES } from './worksheets.constants';

export type CreateWorksheetDto = z.infer<typeof createWorksheetSchema>;
export type UpdateVersionDto = z.infer<typeof updateVersionSchema>;
export type VersionStatusDto = z.infer<typeof versionStatusSchema>;
export type ConvertDto = z.infer<typeof convertSchema>;
export type CreateTaxProfileDto = z.infer<typeof createTaxProfileSchema>;
export type UpdateTaxProfileDto = z.infer<typeof updateTaxProfileSchema>;
export type ListTaxProfilesDto = z.infer<typeof listTaxProfilesSchema>;
export type Frequency = (typeof FREQUENCIES)[number];
export type LineDto = NonNullable<CreateWorksheetDto['lines']>[number];
export type OptionDto = NonNullable<CreateWorksheetDto['options']>[number];

export const TAX_PROFILE_SELECT = {
  id: true,
  name: true,
  ratePercent: true,
  hasTradeCredit: true,
  isActive: true,
} satisfies Prisma.TaxProfileSelect;
export type TaxProfile = Prisma.TaxProfileGetPayload<{ select: typeof TAX_PROFILE_SELECT }>;

export const VERSION_INCLUDE = {
  lines: { orderBy: { position: 'asc' } },
  options: { orderBy: { position: 'asc' } },
  worksheet: true,
} satisfies Prisma.WorksheetVersionInclude;
export type VersionRow = Prisma.WorksheetVersionGetPayload<{ include: typeof VERSION_INCLUDE }>;
export type OptionRow = VersionRow['options'][number];

export const INTEREST_REF_INCLUDE = { vehicle: true } satisfies Prisma.LeadVehicleInclude;
export type InterestRef = Prisma.LeadVehicleGetPayload<{ include: typeof INTEREST_REF_INCLUDE }>;

/** What a version is worked out from, as plain numbers. */
export interface QuoteInput {
  purchaseType: string;
  advertisedPrice: number;
  sellingPrice: number;
  lines: Pick<LineDto, 'chargeType' | 'isSelected' | 'amount' | 'taxCode'>[] | QuoteLine[];
  hasTrade: boolean;
  tradeValue: number | null;
  payoffAmount: number | null;
  taxRatePercent: number | null;
  hasTradeCredit: boolean;
  licensing: number;
  downPayment: number;
  depositReceived: number;
}

export interface QuoteLine {
  chargeType: string;
  isSelected: boolean;
  amount: number | null;
  taxCode: string | null;
}

/** Null amounts wait for a verified payoff, or do not exist for this purchase type. */
export interface QuoteTotals {
  discount: number;
  productTotal: number;
  feeTotal: number;
  subtotal: number;
  taxTotal: number;
  tradeTaxCredit: number;
  purchaseTotal: number;
  tradeEquity: number | null;
  netPrice: number | null;
  amountFinanced: number | null;
  balanceDue: number | null;
}

export interface PaymentTerms {
  ratePercent: number;
  termMonths: number;
  frequency: Frequency;
}

export interface PaymentSchedule {
  principal: number;
  paymentCount: number;
  paymentAmount: number;
  finalPayment: number;
  totalPayments: number;
  borrowingCost: number;
}

/** The entered values of a version, ready to save; the lists replace the saved ones. */
export interface VersionData {
  columns: Omit<
    Prisma.WorksheetVersionUncheckedCreateInput,
    'dealerId' | 'worksheetId' | 'versionNumber' | 'lines' | 'options' | 'paymentOptionId'
  >;
  lines: LineDto[];
  options: (OptionDto & PaymentSchedule)[];
  selectedOption: number | null;
}

export interface VersionTarget {
  lead: LeadRef;
  interest: InterestRef;
  stamp: Stamp;
}
