import { Injectable } from '@nestjs/common';
import { BaseRepository } from '@database/base.repository';
import { SUMMARY_SELECT, type SummaryRow } from './lead-summary.types';

@Injectable()
export class LeadSummaryRepository extends BaseRepository {
  find(id: string): Promise<SummaryRow | null> {
    return this.db.lead.findFirst({ where: { id }, select: SUMMARY_SELECT });
  }

  countAttempts(leadId: string): Promise<number> {
    return this.db.communication.count({ where: { leadId } });
  }
}
