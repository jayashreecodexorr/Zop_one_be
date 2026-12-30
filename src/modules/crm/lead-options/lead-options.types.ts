import type { LeadOptionKind, Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { addOptionSchema } from './dto/lead-options.dto';

export type AddOptionDto = z.infer<typeof addOptionSchema>;

/** One choice of a list, as the API sends it. */
export interface OptionItem {
  code: string;
  label: string;
  /** Only in lists whose entries belong to another entry; null shows it for every one. */
  parentCode?: string | null;
}

/** An entry the CRM knows by code; a default one comes with a new dealership. */
export interface KnownOption extends OptionItem {
  isDefault?: true;
}

export const OPTION_SELECT = {
  kind: true,
  code: true,
  label: true,
  nameKey: true,
  parentCode: true,
  isDefault: true,
} satisfies Prisma.LeadOptionSelect;

export type OptionRow = Prisma.LeadOptionGetPayload<{ select: typeof OPTION_SELECT }>;

export type NewOption = Pick<
  Prisma.LeadOptionCreateManyInput,
  'kind' | 'code' | 'label' | 'nameKey' | 'parentCode' | 'isDefault' | 'position'
>;

/** Label by code, in the order of the list. */
export type OptionLabels = ReadonlyMap<string, string>;

/** The codes a record chose, by the name of their list. */
export type OptionChoices = Partial<Record<LeadOptionKind, string | string[] | null | undefined>>;

/** Response of GET /leads/options: each list by its name. */
export type OptionLists = Record<string, readonly OptionItem[]>;

/** Response of POST /leads/options; isNew is false when the list already had it. */
export interface AddedOption extends OptionItem {
  kind: LeadOptionKind;
  isNew: boolean;
}
