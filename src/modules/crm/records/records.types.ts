import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { MILESTONES, RECORD_TYPES } from './records.constants';
import type {
  activitySchema,
  fileLinkSchema,
  recordFilterSchema,
  uploadSchema,
} from './dto/records.dto';

export type RecordType = (typeof RECORD_TYPES)[number];
export type Milestone = keyof typeof MILESTONES;
export type UploadDto = z.infer<typeof uploadSchema>;
export type RecordFilterDto = z.infer<typeof recordFilterSchema>;
export type ActivityDto = z.infer<typeof activitySchema>;
export type FileLinkDto = z.infer<typeof fileLinkSchema>;

/** The lead a record belongs to, once the user may see it. */
export const LEAD_REF_SELECT = {
  id: true,
  storeId: true,
  customerId: true,
  ownerId: true,
  sourceId: true,
  purchaseType: true,
  journeyStage: true,
  customer: {
    select: {
      firstName: true,
      lastName: true,
      phone: true,
      mobile: true,
      email: true,
      emailOptOut: true,
      smsOptOut: true,
    },
  },
} satisfies Prisma.LeadSelect;

export type LeadRef = Prisma.LeadGetPayload<{ select: typeof LEAD_REF_SELECT }>;

/** Who makes a change: columns every new row of a tenant table starts with. */
export interface Stamp {
  dealerId: string;
  createdBy: string;
  updatedBy: string;
}

/** One event to write; a summary never holds private values. */
export interface ActivityDraft {
  dealerId: string;
  actorId: string | null;
  leadId: string;
  recordType: string;
  recordId: string;
  eventCode: string;
  summary: string;
  changes?: Prisma.InputJsonObject;
}

export interface ActivityItem {
  id: string;
  recordType: string;
  recordId: string;
  eventCode: string;
  occurredAt: Date;
  actor: string;
  summary: string;
  changes: Prisma.JsonValue;
}

export interface ReceivedFile {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}

/** Where an uploaded file goes, checked by the module that takes it. */
export interface FileTarget {
  leadId: string;
  recordType: RecordType;
  recordId: string;
  category: string;
  requestId?: string;
  previousFileId?: string;
}

export type AttachmentRow = Prisma.AttachmentGetPayload<object>;

/** A file as the API sends it; url opens it for a few minutes. */
export interface StoredFile {
  id: string;
  recordType: string;
  recordId: string;
  requestId: string | null;
  category: string;
  name: string;
  mimeType: string;
  size: number;
  uploadedBy: string;
  uploadedAt: Date;
  previousFileId: string | null;
  url: string;
}
