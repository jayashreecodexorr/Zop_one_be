import { toDay } from '@common/utils/day.util';
import type { LeadDetail, LeadDetailRow } from './lead-detail.types';

export const fieldsOf = (row: LeadDetailRow): LeadDetail['fields'] => ({
  subsourceId: row.subsourceId,
  bdcIds: row.bdcIds,
  leadType: row.leadType,
  financeAdvisorId: row.financeAdvisorId,
  paymentFrequency: row.paymentFrequency,
  maxBiweeklyBudget: row.maxBiweeklyBudget,
  hasTrade: row.hasTrade,
  cosignerAvailable: row.cosignerAvailable,
  storeVisitDate: toDay(row.storeVisitDate),
  beBackAt: row.beBackAt,
  conversationState: row.conversationState,
  socialLeadId: row.socialLeadId,
  originalMessage: row.originalMessage,
});

export const milestonesOf = (row: LeadDetailRow): LeadDetail['milestones'] => ({
  createdAt: row.createdAt,
  firstContactAt: row.firstContactAt,
  firstBookingAt: row.firstBookingAt,
  firstVisitAt: row.firstVisitAt,
  firstDriveAt: row.firstDriveAt,
  firstQuoteAt: row.firstQuoteAt,
  soldAt: row.soldAt,
});
