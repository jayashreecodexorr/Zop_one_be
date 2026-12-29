import type { LeadStatus, Prisma } from '@prisma/client';
import { toPhoneKey } from '@common/utils/phone.util';
import { toUserSummary } from '../leads/leads.util';
import { FLAG_EVIDENCE, OPEN_LEAD_STATUSES } from './customers.constants';
import type {
  CustomerItem,
  CustomerLead,
  CustomerLeadRow,
  CustomerRow,
  LeadStatusRow,
  PersonName,
  PreferenceKey,
  UpdateCustomerDto,
} from './customers.types';

const OPEN = new Set<LeadStatus>(OPEN_LEAD_STATUSES);

export const fullName = ({ firstName, lastName }: PersonName): string =>
  `${firstName} ${lastName}`.trim();

/** Customers with the same phone (last 10 digits) or email; null when neither is given. */
export const sameCustomerWhere = (
  phone?: string | null,
  email?: string | null,
): Prisma.CustomerWhereInput | null => {
  const or: Prisma.CustomerWhereInput[] = [
    ...(phone ? [{ phoneKey: toPhoneKey(phone) }] : []),
    ...(email ? [{ email: email.toLowerCase() }] : []),
  ];
  return or.length ? { OR: or } : null;
};

const openCount = (leads: LeadStatusRow[]): number =>
  leads.filter(({ statusCode }) => OPEN.has(statusCode)).length;

export const toCustomerItem = ({ leads, createdAt, ...row }: CustomerRow): CustomerItem => ({
  id: row.id,
  name: fullName(row),
  firstName: row.firstName,
  lastName: row.lastName,
  mobile: row.mobile ?? '',
  preferredChannel: row.preferredChannel,
  languageCode: row.languageCode,
  emailOptOut: row.emailOptOut,
  smsOptOut: row.smsOptOut,
  rowVersion: row.rowVersion,
  phone: row.phone ?? '',
  email: row.email ?? '',
  leadsCount: leads.length,
  openLeadsCount: openCount(leads),
  lastActivityAt: leads
    .map((lead) => lead.lastActivityAt ?? lead.createdAt)
    .reduce((latest, at) => (at > latest ? at : latest), createdAt),
  createdAt,
});

export const toCustomerLead = ({ vehicles, owner, ...lead }: CustomerLeadRow): CustomerLead => ({
  ...lead,
  vehicle: vehicles[0]?.name ?? null,
  owner: owner ? toUserSummary(owner) : null,
});

/** Opt-out flags that differ, as lines of the preference history. */
export const flagChanges = (
  row: CustomerRow,
  dto: UpdateCustomerDto,
): Pick<Prisma.ContactPreferenceCreateManyInput, PreferenceKey>[] =>
  (
    [
      ['email', row.emailOptOut, dto.emailOptOut],
      ['sms', row.smsOptOut, dto.smsOptOut],
    ] as const
  )
    .filter(([, before, after]) => after !== undefined && after !== before)
    .map(([channel, , after]) => ({
      channel,
      preference: after ? 'opted_out' : 'opted_in',
      effectiveAt: new Date(),
      evidenceRef: FLAG_EVIDENCE,
    }));
