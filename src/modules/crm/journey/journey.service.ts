import { Injectable } from '@nestjs/common';
import { JourneyRepository } from './journey.repository';
import type { StepRow } from './journey.types';

/** The steps of the sales journey of the dealership, kept in the journey_steps table. */
@Injectable()
export class JourneyService {
  constructor(private readonly journeyRepository: JourneyRepository) {}

  steps(): Promise<StepRow[]> {
    return this.journeyRepository.list();
  }
}
