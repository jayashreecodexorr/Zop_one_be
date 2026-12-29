import { Injectable } from '@nestjs/common';
import { BaseRepository } from '@database/base.repository';
import type { Stamp } from '../records/records.types';
import {
  TAX_PROFILE_SELECT,
  type CreateTaxProfileDto,
  type TaxProfile,
  type UpdateTaxProfileDto,
} from './worksheets.types';

@Injectable()
export class TaxProfilesRepository extends BaseRepository {
  list(isActiveOnly: boolean): Promise<TaxProfile[]> {
    return this.db.taxProfile.findMany({
      where: isActiveOnly ? { isActive: true } : {},
      select: TAX_PROFILE_SELECT,
      orderBy: { name: 'asc' },
    });
  }

  find(id: string): Promise<TaxProfile | null> {
    return this.db.taxProfile.findFirst({ where: { id }, select: TAX_PROFILE_SELECT });
  }

  create(dto: CreateTaxProfileDto, stamp: Stamp): Promise<TaxProfile> {
    return this.db.taxProfile.create({ data: { ...stamp, ...dto }, select: TAX_PROFILE_SELECT });
  }

  update(id: string, dto: UpdateTaxProfileDto, updatedBy: string): Promise<TaxProfile> {
    return this.db.taxProfile.update({
      where: { id },
      data: { ...dto, updatedBy, rowVersion: { increment: 1 } },
      select: TAX_PROFILE_SELECT,
    });
  }
}
