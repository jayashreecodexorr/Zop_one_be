import type { TenantTx } from '@common/types/repository.types';
import type { Stamp } from '../records/records.types';

/** "Trade: Yes" on a lead opens its first Trade appraisal; one that is there is kept. */
export const openTradeAppraisal = async (
  tx: TenantTx,
  leadId: string,
  sourceId: string,
  stamp: Stamp,
): Promise<void> => {
  if (!(await tx.appraisal.count({ where: { leadId, typeCode: 'trade' } }))) {
    await tx.appraisal.create({
      data: { ...stamp, leadId, sourceId, typeCode: 'trade', statusCode: 'new_request' },
    });
  }
};
