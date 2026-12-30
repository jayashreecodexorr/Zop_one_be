import type { TenantTx } from '@common/types/repository.types';
import type { CreateLeadDto } from '../leads/leads.types';
import type { Stamp } from '../records/records.types';
import { flagChanges } from './customers.util';

/**
 * How the customer wants to be reached, given with a new lead. A saved customer changes only where
 * something was given: an empty choice never clears it, and a lead never opts a customer in again.
 */
export const saveContactChoices = async (
  tx: TenantTx,
  customerId: string,
  { mobile, preferredChannel, languageCode, emailOptOut, smsOptOut }: CreateLeadDto,
  { dealerId, updatedBy }: Stamp,
): Promise<void> => {
  const row = await tx.customer.findFirstOrThrow({ where: { id: customerId } });
  const changes = {
    ...(mobile && !row.mobile ? { mobile } : {}),
    ...(preferredChannel ? { preferredChannel } : {}),
    ...(languageCode ? { languageCode } : {}),
    ...(emailOptOut ? { emailOptOut } : {}),
    ...(smsOptOut ? { smsOptOut } : {}),
  };
  if (!Object.keys(changes).length) {
    return;
  }
  await tx.customer.updateMany({
    where: { id: customerId },
    data: { ...changes, updatedBy, rowVersion: { increment: 1 } },
  });
  await tx.contactPreference.createMany({
    data: flagChanges(row, changes).map((change) => ({
      ...change,
      dealerId,
      customerId,
      createdBy: updatedBy,
    })),
  });
};
