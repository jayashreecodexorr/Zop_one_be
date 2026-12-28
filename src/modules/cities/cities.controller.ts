import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '@database/prisma.service';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { CITIES_API } from './cities.constants';
import type { CityItem } from './cities.types';

/** One read of a shared list: no service or repository is needed. */
@ApiTags(CITIES_API.TAG)
@ApiBearerAuth()
@Controller(CITIES_API.ROUTE)
export class CitiesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiDocs({ summary: CITIES_API.SUMMARY.LIST })
  list(): Promise<CityItem[]> {
    return this.prisma.city.findMany({
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }
}
