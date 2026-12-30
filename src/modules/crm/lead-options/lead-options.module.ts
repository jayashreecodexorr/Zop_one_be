import { Module } from '@nestjs/common';
import { JourneyModule } from '../journey/journey.module';
import { LeadOptionsController } from './lead-options.controller';
import { LeadOptionsRepository } from './lead-options.repository';
import { LeadOptionsService } from './lead-options.service';

@Module({
  imports: [JourneyModule],
  controllers: [LeadOptionsController],
  providers: [LeadOptionsService, LeadOptionsRepository],
  exports: [LeadOptionsService],
})
export class LeadOptionsModule {}
