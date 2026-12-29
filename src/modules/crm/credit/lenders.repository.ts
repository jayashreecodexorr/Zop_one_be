import { Injectable } from '@nestjs/common';
import { BaseRepository } from '@database/base.repository';
import type { Stamp } from '../records/records.types';
import {
  LENDER_SELECT,
  type CreateLenderDto,
  type Lender,
  type UpdateLenderDto,
} from './credit.types';

@Injectable()
export class LendersRepository extends BaseRepository {
  list(isActiveOnly: boolean): Promise<Lender[]> {
    return this.db.lender.findMany({
      where: isActiveOnly ? { isActive: true } : {},
      select: LENDER_SELECT,
      orderBy: { name: 'asc' },
    });
  }

  create(dto: CreateLenderDto, stamp: Stamp): Promise<Lender> {
    return this.db.lender.create({ data: { ...stamp, ...dto }, select: LENDER_SELECT });
  }

  update(id: string, dto: UpdateLenderDto, updatedBy: string): Promise<Lender> {
    return this.db.lender.update({
      where: { id },
      data: { ...dto, updatedBy, rowVersion: { increment: 1 } },
      select: LENDER_SELECT,
    });
  }
}
