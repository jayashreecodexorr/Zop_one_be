import { z } from 'zod';
import { MESSAGES } from '@common/constants';
import { LEAD_STATUSES } from '../../leads/leads.constants';
import { createLeadSchema } from '../../leads/dto/create-lead.dto';
import { conversationState, leadFieldsShape } from '../../leads/dto/lead-fields.dto';
import { LEAD_PAGE_LIMITS } from '../lead-page.constants';
import {
  appointmentSchema,
  appointmentStatusSchema,
  journeyStepSchema,
  nextActionSchema,
  requestedItemsSchema,
  showroomSchema,
} from './lead-actions.dto';

const leadFields = createLeadSchema.shape;

/**
 * Body of PATCH /leads/:id: every change of the lead page. Every field is optional; the customer
 * (name, phone, email) is not changed here. status_code sold is Mark as Sold, with the vehicle of the lead.
 */
export const updateLeadSchema = z
  .strictObject({
    storeId: z.uuid(),
    sourceId: leadFields.sourceId,
    campaignId: leadFields.campaignId.unwrap(),
    ownerId: z.uuid(),
    bdcIds: leadFields.bdcIds.unwrap(),
    journeyStep: journeyStepSchema,
    purchaseType: leadFields.purchaseType,
    vehicles: leadFields.vehicles,
    profile: leadFields.profile.unwrap(),
    tradeIn: leadFields.tradeIn.unwrap(),
    isTradeAgreed: z.boolean(),
    note: leadFields.note,
    statusCode: z.enum(LEAD_STATUSES),
    statusReason: z.string().trim().max(LEAD_PAGE_LIMITS.REASON_MAX),
    isFlagged: z.boolean(),
    nextAction: nextActionSchema,
    nextActionDone: z.boolean(),
    appointment: appointmentSchema,
    appointmentStatus: appointmentStatusSchema,
    showroom: showroomSchema,
    requestedItems: requestedItemsSchema,
    ...leadFieldsShape,
    conversationState,
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, { message: MESSAGES.DETAIL.UPDATE_EMPTY })
  .refine(({ appointment, appointmentStatus }) => !(appointment && appointmentStatus), {
    message: MESSAGES.DETAIL.APPOINTMENT_BOTH,
    path: ['appointmentStatus'],
  });
