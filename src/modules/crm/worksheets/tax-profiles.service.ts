import { Injectable } from '@nestjs/common';
import { RecordsService } from '../records/records.service';
import { TaxProfilesRepository } from './tax-profiles.repository';
import type { CreateTaxProfileDto, TaxProfile, UpdateTaxProfileDto } from './worksheets.types';

@Injectable()
export class TaxProfilesService {
  constructor(
    private readonly taxProfilesRepository: TaxProfilesRepository,
    private readonly recordsService: RecordsService,
  ) {}

  list(isActiveOnly: boolean): Promise<TaxProfile[]> {
    return this.taxProfilesRepository.list(isActiveOnly);
  }

  create(dto: CreateTaxProfileDto): Promise<TaxProfile> {
    return this.taxProfilesRepository.create(dto, this.recordsService.stamp);
  }

  update(id: string, dto: UpdateTaxProfileDto): Promise<TaxProfile> {
    return this.taxProfilesRepository.update(id, dto, this.recordsService.actorId);
  }
}
