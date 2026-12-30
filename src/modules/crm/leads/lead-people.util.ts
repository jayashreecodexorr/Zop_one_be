import type { Prisma } from '@prisma/client';
import type { ContactTimes, Engagement, LeadPeople } from './leads.types';

/** Leads this person works on, as the owner or as one of the BDC people. */
export const onTeam = (userId: string): Prisma.LeadWhereInput => ({
  OR: [{ ownerId: userId }, { bdcIds: { has: userId } }],
});

/** Everyone who works on the lead, the owner first, each person once. */
export const teamOf = ({ ownerId, bdcIds }: LeadPeople): string[] => [
  ...new Set([...(ownerId ? [ownerId] : []), ...bdcIds]),
];

/** The dictionary's badge: nobody sets it by hand. */
export const engagementOf = (
  { lastContactAt, lastActivityAt }: ContactTimes,
  attempts: number,
): Engagement => {
  if (lastContactAt) {
    return 'engaged';
  }
  return attempts > 0 || lastActivityAt ? 'attempted' : 'no_contact';
};
