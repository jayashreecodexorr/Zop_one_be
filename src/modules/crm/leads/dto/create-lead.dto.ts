import { z } from 'zod';
import { LIMITS, MESSAGES } from '@common/constants';
import { leadFieldsShape } from './lead-fields.dto';
import { phoneSchema } from '../../customers/dto/customer.dto';
import {
  CUSTOMER_KINDS,
  LEAD_LIMITS,
  LEAD_SOURCES,
  LEAD_STATUSES,
  LEAD_TYPES,
  START_STAGES,
  TIMEFRAMES,
} from '../leads.constants';

/** Free text where an empty string means "not given"; saved as null. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null);

const amount = z.number().int().min(0).max(LEAD_LIMITS.AMOUNT_MAX).nullable();

export const leadProfileSchema = z
  .strictObject({
    customerKind: z.enum(CUSTOMER_KINDS),
    budgetMin: amount,
    budgetMax: amount,
    paymentGoal: amount,
    maxDownPayment: amount,
    purchaseTimeframe: z.enum(TIMEFRAMES).nullable(),
  })
  .refine(
    ({ budgetMin, budgetMax }) =>
      budgetMin === null || budgetMax === null || budgetMin <= budgetMax,
    { message: MESSAGES.DETAIL.BUDGET_RANGE, path: ['budgetMax'] },
  );

const tradeInSchema = z.strictObject({
  vehicle: z.string().trim().min(1).max(LIMITS.NAME_MAX),
  tradeValue: z.number().int().min(0).max(LEAD_LIMITS.AMOUNT_MAX),
  payoffAmount: z.number().int().min(0).max(LEAD_LIMITS.AMOUNT_MAX),
});

/** A vehicle from the inventory of the dealership. */
const vehicleInterestSchema = z.strictObject({
  inventoryVehicleId: z.uuid(),
  isPrimary: z.boolean(),
});

const NO_PROFILE = {
  customerKind: CUSTOMER_KINDS[0],
  budgetMin: null,
  budgetMax: null,
  paymentGoal: null,
  maxDownPayment: null,
  purchaseTimeframe: null,
};

/**
 * Body of POST /leads. Fields after `note` are optional, so a short form works too.
 * The name, phone and email are used only when no customerId is given.
 */
export const createLeadSchema = z
  .strictObject({
    customerId: z.uuid().nullable(),
    firstName: z.string().trim().min(1).max(LIMITS.NAME_MAX),
    lastName: z.string().trim().max(LIMITS.NAME_MAX),
    phone: phoneSchema.or(z.literal('')),
    email: z.email().max(LIMITS.EMAIL_MAX).toLowerCase().or(z.literal('')),
    source: z.enum(LEAD_SOURCES),
    campaign: optionalText(LEAD_LIMITS.CAMPAIGN_MAX),
    ownerId: z.uuid().nullable(),
    journeyStage: z.enum(START_STAGES),
    purchaseType: z.enum(LEAD_TYPES),
    vehicles: z.array(vehicleInterestSchema).max(LEAD_LIMITS.VEHICLES_MAX),
    note: optionalText(LEAD_LIMITS.NOTE_MAX),
    storeId: z.uuid().optional(),
    bdcAgentId: z.uuid().nullable().default(null),
    profile: leadProfileSchema.default(NO_PROFILE),
    tradeIn: tradeInSchema.nullable().default(null),
    ...z.strictObject(leadFieldsShape).partial().shape,
    mobile: phoneSchema.or(z.literal('')).default(''),
    statusCode: z.enum(LEAD_STATUSES).exclude(['sold']).default('not_contacted'),
    socialLeadId: optionalText(LEAD_LIMITS.SOCIAL_ID_MAX).optional(),
    originalMessage: optionalText(LIMITS.LONG_TEXT_MAX).optional(),
  })
  .refine(({ profile, paymentFrequency }) => profile.paymentGoal === null || paymentFrequency, {
    message: MESSAGES.DETAIL.PAYMENT_FREQUENCY,
    path: ['paymentFrequency'],
  })
  .refine(({ phone, mobile, email }) => phone || mobile || email, {
    message: MESSAGES.DETAIL.PHONE_OR_EMAIL,
    path: ['phone'],
  })
  .refine(({ vehicles }) => vehicles.filter(({ isPrimary }) => isPrimary).length <= 1, {
    message: MESSAGES.DETAIL.ONE_PRIMARY_VEHICLE,
    path: ['vehicles'],
  });
