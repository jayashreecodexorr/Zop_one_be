import { Injectable } from '@nestjs/common';
import { BaseRepository } from '@database/base.repository';
import { STEP_SELECT, type StepRow } from './journey.types';

/** this.db adds dealer_id, so each dealership has its own steps. */
@Injectable()
export class JourneyRepository extends BaseRepository {
  list(): Promise<StepRow[]> {
    return this.db.journeyStep.findMany({
      select: STEP_SELECT,
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    });
  }
}
