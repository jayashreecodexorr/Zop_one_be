import { Module } from '@nestjs/common';
import { LocationScopeService } from './location-scope.service';

@Module({
  providers: [LocationScopeService],
  exports: [LocationScopeService],
})
export class ScopeModule {}
