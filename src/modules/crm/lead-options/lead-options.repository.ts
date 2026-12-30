import { Injectable } from '@nestjs/common';
import type { LeadOptionKind } from '@prisma/client';
import { BaseRepository } from '@database/base.repository';
import { OPTION_SELECT, type NewOption, type OptionRow } from './lead-options.types';

/** this.db adds dealer_id, so each dealership has its own lists. */
@Injectable()
export class LeadOptionsRepository extends BaseRepository {
  /** The defaults in their order, then the ones people added by name. */
  list(kind?: LeadOptionKind): Promise<OptionRow[]> {
    return this.db.leadOption.findMany({
      where: kind ? { kind } : {},
      select: OPTION_SELECT,
      orderBy: [{ isDefault: 'desc' }, { position: 'asc' }, { label: 'asc' }],
    });
  }

  /** The unique indexes skip an entry that is there, also when two people add it at once. */
  async add(options: NewOption[], createdBy: string): Promise<number> {
    const { dealerId } = this.context;
    const { count } = await this.db.leadOption.createMany({
      data: options.map((option) => ({ ...option, dealerId, createdBy })),
      skipDuplicates: true,
    });
    return count;
  }
}
