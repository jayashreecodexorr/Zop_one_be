import { Module } from '@nestjs/common';
import { JourneyRepository } from './journey.repository';
import { JourneyService } from './journey.service';

@Module({
  providers: [JourneyService, JourneyRepository],
  exports: [JourneyService],
})
export class JourneyModule {}
