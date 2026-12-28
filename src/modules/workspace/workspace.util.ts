import type {
  AccountMembership,
  AccountRow,
  AccountSummary,
  LinkedAccountItem,
  LinkRow,
} from './workspace.types';

/** Null when the membership has no dealership, which the select already leaves out. */
export const toAccountSummary = (
  { id, email }: AccountRow,
  { tenant, role }: AccountMembership,
): AccountSummary | null =>
  tenant
    ? {
        userId: id,
        email,
        dealerId: tenant.id,
        tenantName: tenant.name,
        locationName: tenant.locations[0]?.name ?? '',
        roleName: role.name,
      }
    : null;

/** Empty when the linked dealership is gone or the login left it. */
export const toLinkedAccount = ({
  linkedUser,
  linkedDealerId,
  credentialVersion,
}: LinkRow): LinkedAccountItem[] => {
  const membership = linkedUser.memberships.find(({ dealerId }) => dealerId === linkedDealerId);
  const summary = membership ? toAccountSummary(linkedUser, membership) : null;
  if (!summary) {
    return [];
  }
  const isCurrent = credentialVersion === linkedUser.credentialVersion;
  return [{ ...summary, status: isCurrent ? 'active' : 'reauth_required' }];
};
