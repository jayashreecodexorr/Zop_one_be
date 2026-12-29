import type { Prisma } from '@prisma/client';
import { fullName } from '../customers/customers.util';
import type {
  ContactChannel,
  LeadAppointment,
  LeadListItem,
  LeadListRow,
  ListLeadsDto,
  LeadNextAction,
  MemberRow,
  ScheduleFields,
  UserSummary,
} from './leads.types';

export const toUserSummary = ({ id, name, memberships }: MemberRow): UserSummary => ({
  id,
  name,
  title: memberships[0]?.role.name ?? '',
});

const contactChannels = (phone: string | null, email: string | null): ContactChannel[] => [
  ...(phone ? (['call', 'sms'] as const) : []),
  ...(email ? (['email'] as const) : []),
];

export const appointmentOf = (lead: ScheduleFields): LeadAppointment | null =>
  lead.appointmentAt
    ? {
        startsAt: lead.appointmentAt,
        purpose: lead.appointmentPurpose ?? '',
        isConfirmed: lead.isAppointmentConfirmed,
      }
    : null;

export const nextActionOf = (lead: ScheduleFields, now: Date): LeadNextAction | null =>
  lead.nextActionType && lead.nextActionDueAt
    ? {
        type: lead.nextActionType,
        title: lead.nextActionTitle ?? '',
        dueAt: lead.nextActionDueAt,
        isOverdue: lead.nextActionDueAt < now,
        forAppointment: lead.isNextActionForAppointment,
      }
    : null;

export const toLeadListItem = (
  { customer, owner, vehicles, ...lead }: LeadListRow,
  now: Date,
): LeadListItem => ({
  id: lead.id,
  leadNumber: lead.leadNumber,
  name: fullName(customer),
  phone: customer.phone ?? '',
  email: customer.email ?? '',
  contactChannels: contactChannels(customer.phone, customer.email),
  owner: owner ? toUserSummary(owner) : null,
  source: lead.source,
  campaign: lead.campaign,
  statusCode: lead.statusCode,
  purchaseType: lead.purchaseType,
  journeyStage: lead.journeyStage,
  vehicles: vehicles.map(({ name }) => name),
  appointment: appointmentOf(lead),
  nextAction: nextActionOf(lead, now),
  lastActivity:
    lead.lastActivityAt && lead.lastActivityChannel
      ? { channel: lead.lastActivityChannel, at: lead.lastActivityAt }
      : null,
  isUnread: lead.isUnread,
});

const byName = (order: Prisma.SortOrder): Prisma.LeadOrderByWithRelationInput[] => [
  { customer: { firstName: order } },
  { customer: { lastName: order } },
];

const SORT_ORDERS: Readonly<
  Record<NonNullable<ListLeadsDto['sort']>, Prisma.LeadOrderByWithRelationInput[]>
> = {
  name: byName('asc'),
  '-name': byName('desc'),
  owner: [{ owner: { name: 'asc' } }],
  '-owner': [{ owner: { name: 'desc' } }],
  journey: [{ journeyStage: 'asc' }],
  '-journey': [{ journeyStage: 'desc' }],
};

/** Newest first unless a sort is asked; "-name" is descending. */
export const leadOrder = (sort: ListLeadsDto['sort']): Prisma.LeadOrderByWithRelationInput[] => [
  ...(sort ? SORT_ORDERS[sort] : []),
  { createdAt: 'desc' },
  { id: 'desc' },
];
