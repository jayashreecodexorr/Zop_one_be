import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { LeadRef, Stamp } from '../records/records.types';
import type {
  createInquirySchema,
  createItemSchema,
  createPreferenceSchema,
  updateItemSchema,
  updatePreferenceSchema,
} from './dto/lead-records.dto';

export type CreateInquiryDto = z.infer<typeof createInquirySchema>;
export type CreatePreferenceDto = z.infer<typeof createPreferenceSchema>;
export type UpdatePreferenceDto = z.infer<typeof updatePreferenceSchema>;
export type PreferredVehicle = Pick<CreatePreferenceDto, 'makeId' | 'modelId'>;
export type CreateItemDto = z.infer<typeof createItemSchema>;
export type UpdateItemDto = z.infer<typeof updateItemSchema>;

export type InquiryRow = Prisma.InquiryGetPayload<object>;
export type PreferenceRow = Prisma.VehiclePreferenceGetPayload<object>;
export type ItemRow = Prisma.LeadRequestedItemGetPayload<object>;

export interface RecordTarget {
  lead: LeadRef;
  stamp: Stamp;
}
