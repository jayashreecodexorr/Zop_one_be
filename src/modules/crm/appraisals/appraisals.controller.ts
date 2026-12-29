import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { APPRAISALS_API } from './appraisals.constants';
import { AppraisalsService } from './appraisals.service';
import type * as appraisal from './appraisals.types';
import * as schemas from './dto/appraisal.dto';

const { ID, SUMMARY } = APPRAISALS_API;
const { SUCCESS } = MESSAGES;

@ApiTags(APPRAISALS_API.TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.LEADS_UPDATE)
@Controller()
export class AppraisalsController {
  constructor(private readonly appraisalsService: AppraisalsService) {}

  @Get(APPRAISALS_API.LEAD)
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.LIST })
  list(@Param(ID, uuidPipe) id: string) {
    return this.appraisalsService.list(id);
  }

  @Post(APPRAISALS_API.LEAD)
  @ApiDocs({ summary: SUMMARY.CREATE, body: schemas.createAppraisalSchema })
  async create(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(schemas.createAppraisalSchema)) dto: appraisal.CreateAppraisalDto,
  ) {
    return new ApiResult(await this.appraisalsService.create(id, dto), SUCCESS.CREATED);
  }

  @Patch(APPRAISALS_API.ONE)
  @ApiDocs({ summary: SUMMARY.UPDATE, body: schemas.updateAppraisalSchema })
  async update(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(schemas.updateAppraisalSchema)) dto: appraisal.UpdateAppraisalDto,
  ) {
    return new ApiResult(await this.appraisalsService.update(id, dto), SUCCESS.SAVED);
  }

  @Post(APPRAISALS_API.OFFERS)
  @ApiDocs({ summary: SUMMARY.OFFER, body: schemas.createOfferSchema })
  async addOffer(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(schemas.createOfferSchema)) dto: appraisal.CreateOfferDto,
  ) {
    return new ApiResult(await this.appraisalsService.addOffer(id, dto), SUCCESS.SAVED);
  }

  @Patch(APPRAISALS_API.OFFER)
  @ApiDocs({ summary: SUMMARY.RESPONSE, body: schemas.updateOfferSchema })
  async updateOffer(
    @Param(ID, uuidPipe) id: string,
    @Param(APPRAISALS_API.OFFER_ID, uuidPipe) offerId: string,
    @Body(new ZodValidationPipe(schemas.updateOfferSchema)) dto: appraisal.UpdateOfferDto,
  ) {
    return new ApiResult(await this.appraisalsService.updateOffer(id, offerId, dto), SUCCESS.SAVED);
  }

  @Post(APPRAISALS_API.PHOTOS)
  @ApiDocs({ summary: SUMMARY.PHOTO, query: schemas.appraisalPhotoSchema })
  async addPhoto(
    @Param(ID, uuidPipe) id: string,
    @Query(new ZodValidationPipe(schemas.appraisalPhotoSchema)) query: appraisal.AppraisalPhotoDto,
    @Req() request: FastifyRequest,
  ) {
    return new ApiResult(
      await this.appraisalsService.addPhoto(id, request, query),
      SUCCESS.UPLOADED,
    );
  }

  @Post(APPRAISALS_API.DOCUMENTS)
  @ApiDocs({ summary: SUMMARY.DOCUMENT, query: schemas.appraisalDocumentSchema })
  async addDocument(
    @Param(ID, uuidPipe) id: string,
    @Query(new ZodValidationPipe(schemas.appraisalDocumentSchema))
    query: appraisal.AppraisalDocumentDto,
    @Req() request: FastifyRequest,
  ) {
    const saved = await this.appraisalsService.addDocument(id, request, query);
    return new ApiResult(saved, SUCCESS.UPLOADED);
  }

  @Delete(APPRAISALS_API.DOCUMENT)
  @ApiDocs({ summary: SUMMARY.DELETE_FILE })
  async removeDocument(
    @Param(ID, uuidPipe) id: string,
    @Param(APPRAISALS_API.DOCUMENT_ID, uuidPipe) documentId: string,
  ) {
    const saved = await this.appraisalsService.removeDocument(id, documentId);
    return new ApiResult(saved, SUCCESS.DELETED);
  }

  @Post(APPRAISALS_API.NOTES)
  @ApiDocs({ summary: SUMMARY.NOTE, body: schemas.appraisalNoteSchema })
  async addNote(
    @Param(ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(schemas.appraisalNoteSchema)) dto: appraisal.AppraisalNoteDto,
  ) {
    return new ApiResult(await this.appraisalsService.addNote(id, dto), SUCCESS.SAVED);
  }
}
