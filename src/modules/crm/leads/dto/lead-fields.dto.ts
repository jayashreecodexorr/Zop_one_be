import { z } from 'zod';
import { optionCode } from '../../lead-options/dto/lead-options.dto';
import { day, time } from '../../records/dto/fields.dto';
import {
  CONVERSATION_STATES,
  LEAD_KINDS,
  LEAD_LIMITS,
  PAYMENT_FREQUENCIES,
  YES_NO,
} from '../leads.constants';

/** Fields of pages 4 and 5 of the dictionary that a new lead and an edit share. */
export const leadFieldsShape = {
  subsourceId: optionCode.nullable(),
  leadType: z.enum(LEAD_KINDS).nullable(),
  financeAdvisorId: z.uuid().nullable(),
  paymentFrequency: z.enum(PAYMENT_FREQUENCIES).nullable(),
  maxBiweeklyBudget: z.number().int().min(0).max(LEAD_LIMITS.AMOUNT_MAX).nullable(),
  hasTrade: z.enum(YES_NO).nullable(),
  cosignerAvailable: z.enum(YES_NO).nullable(),
  storeVisitDate: day.nullable(),
  beBackAt: time.nullable(),
};

export const conversationState = z.enum(CONVERSATION_STATES);
