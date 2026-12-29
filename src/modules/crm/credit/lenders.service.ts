import { Injectable } from '@nestjs/common';
import { RecordsService } from '../records/records.service';
import type { CreateLenderDto, Lender, UpdateLenderDto } from './credit.types';
import { LendersRepository } from './lenders.repository';

@Injectable()
export class LendersService {
  constructor(
    private readonly lendersRepository: LendersRepository,
    private readonly recordsService: RecordsService,
  ) {}

  list(isActiveOnly: boolean): Promise<Lender[]> {
    return this.lendersRepository.list(isActiveOnly);
  }

  create(dto: CreateLenderDto): Promise<Lender> {
    return this.lendersRepository.create(dto, this.recordsService.stamp);
  }

  update(id: string, dto: UpdateLenderDto): Promise<Lender> {
    return this.lendersRepository.update(id, dto, this.recordsService.actorId);
  }
}
