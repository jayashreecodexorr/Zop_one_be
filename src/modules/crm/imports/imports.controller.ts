import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { HTTP_STATUS, MESSAGES } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { importMappingSchema } from './dto/import.dto';
import { IMPORTS_API } from './imports.constants';
import { ImportsService } from './imports.service';
import type { ImportMappingDto } from './imports.types';

/** One import for leads, customers and inventory; type says which. The permission depends on the type. */
@ApiTags(IMPORTS_API.TAG)
@ApiBearerAuth()
@Controller(IMPORTS_API.ROUTE)
export class ImportsController {
  constructor(private readonly importsService: ImportsService) {}

  @Post(IMPORTS_API.PREVIEW)
  @HttpCode(HTTP_STATUS.OK)
  @ApiDocs({ summary: IMPORTS_API.SUMMARY.PREVIEW })
  preview(@Req() request: FastifyRequest) {
    return this.importsService.preview(request);
  }

  @Post(IMPORTS_API.VALIDATE)
  @HttpCode(HTTP_STATUS.OK)
  @ApiDocs({ summary: IMPORTS_API.SUMMARY.VALIDATE, body: importMappingSchema })
  validate(@Body(new ZodValidationPipe(importMappingSchema)) dto: ImportMappingDto) {
    return this.importsService.validate(dto);
  }

  @Post()
  @HttpCode(HTTP_STATUS.OK)
  @ApiDocs({ summary: IMPORTS_API.SUMMARY.RUN, body: importMappingSchema })
  async run(@Body(new ZodValidationPipe(importMappingSchema)) dto: ImportMappingDto) {
    return new ApiResult(await this.importsService.run(dto), MESSAGES.SUCCESS.IMPORTED);
  }
}
