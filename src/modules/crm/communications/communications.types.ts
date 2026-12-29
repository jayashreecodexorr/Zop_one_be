import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { LeadRef, Stamp } from '../records/records.types';
import type {
  createCommunicationSchema,
  listCommunicationsSchema,
  updateCommunicationSchema,
} from './dto/communication.dto';

export type ListCommunicationsDto = z.infer<typeof listCommunicationsSchema>;
export type CreateCommunicationDto = z.infer<typeof createCommunicationSchema>;
export type UpdateCommunicationDto = z.infer<typeof updateCommunicationSchema>;
export type CommunicationRow = Prisma.CommunicationGetPayload<object>;

export interface NewCommunication {
  lead: LeadRef;
  stamp: Stamp;
  dto: CreateCommunicationDto;
  endpoint: string;
}
