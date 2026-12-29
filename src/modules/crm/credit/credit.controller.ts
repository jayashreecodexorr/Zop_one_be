import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { FastifyRequest } from 'fastify';
import { MESSAGES, PERMISSION } from '@common/constants';
import { ApiResult } from '@common/types/api.types';
import { ApiDocs } from '@middleware/api-docs.decorator';
import { RequirePermission } from '@middleware/auth.decorators';
import { uuidPipe, ZodValidationPipe } from '@middleware/zod-validation.pipe';
import { CREDIT_API } from './credit.constants';
import { CreditService } from './credit.service';
import type * as credit from './credit.types';
import { createApplicantSchema, updateApplicantSchema } from './dto/applicant.dto';
import {
  creditDocumentSchema,
  financeNoteSchema,
  revealSchema,
  updateCreditSchema,
} from './dto/credit.dto';

const { SUMMARY } = CREDIT_API;
const { SUCCESS } = MESSAGES;

/** Reading and starting is for everyone on the lead; the rest is finance work (credit.viewSensitive). */
@ApiTags(CREDIT_API.TAG)
@ApiBearerAuth()
@RequirePermission(PERMISSION.CREDIT_VIEW_SENSITIVE)
@Controller(CREDIT_API.APPLICATION)
export class CreditController {
  constructor(private readonly creditService: CreditService) {}

  @Get()
  @RequirePermission(PERMISSION.LEADS_VIEW)
  @ApiDocs({ summary: SUMMARY.GET })
  get(@Param(CREDIT_API.ID, uuidPipe) id: string) {
    return this.creditService.get(id);
  }

  @Post()
  @RequirePermission(PERMISSION.LEADS_UPDATE)
  @ApiDocs({ summary: SUMMARY.START })
  async start(@Param(CREDIT_API.ID, uuidPipe) id: string) {
    return new ApiResult(await this.creditService.start(id), SUCCESS.CREATED);
  }

  @Patch()
  @ApiDocs({ summary: SUMMARY.UPDATE, body: updateCreditSchema })
  async update(
    @Param(CREDIT_API.ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(updateCreditSchema)) dto: credit.UpdateCreditDto,
  ) {
    return new ApiResult(await this.creditService.update(id, dto), SUCCESS.SAVED);
  }

  @Post(CREDIT_API.APPLICANTS)
  @ApiDocs({ summary: SUMMARY.ADD, body: createApplicantSchema })
  async addApplicant(
    @Param(CREDIT_API.ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(createApplicantSchema)) dto: credit.CreateApplicantDto,
  ) {
    return new ApiResult(await this.creditService.addApplicant(id, dto), SUCCESS.SAVED);
  }

  @Patch(CREDIT_API.APPLICANT)
  @ApiDocs({ summary: SUMMARY.CHANGE, body: updateApplicantSchema })
  async updateApplicant(
    @Param(CREDIT_API.ID, uuidPipe) id: string,
    @Param(CREDIT_API.APPLICANT_ID, uuidPipe) applicantId: string,
    @Body(new ZodValidationPipe(updateApplicantSchema)) dto: credit.UpdateApplicantDto,
  ) {
    const saved = await this.creditService.updateApplicant(id, applicantId, dto);
    return new ApiResult(saved, SUCCESS.SAVED);
  }

  @Delete(CREDIT_API.APPLICANT)
  @ApiDocs({ summary: SUMMARY.REMOVE })
  async removeApplicant(
    @Param(CREDIT_API.ID, uuidPipe) id: string,
    @Param(CREDIT_API.APPLICANT_ID, uuidPipe) applicantId: string,
  ) {
    return new ApiResult(
      await this.creditService.removeApplicant(id, applicantId),
      SUCCESS.DELETED,
    );
  }

  @Post(CREDIT_API.REVEAL)
  @ApiDocs({ summary: SUMMARY.REVEAL, body: revealSchema })
  reveal(
    @Param(CREDIT_API.ID, uuidPipe) id: string,
    @Param(CREDIT_API.APPLICANT_ID, uuidPipe) applicantId: string,
    @Body(new ZodValidationPipe(revealSchema)) dto: credit.RevealDto,
  ) {
    return this.creditService.reveal(id, applicantId, dto);
  }

  @Post(CREDIT_API.DOCUMENTS)
  @ApiDocs({ summary: SUMMARY.UPLOAD, query: creditDocumentSchema })
  async upload(
    @Param(CREDIT_API.ID, uuidPipe) id: string,
    @Query(new ZodValidationPipe(creditDocumentSchema)) query: credit.CreditDocumentDto,
    @Req() request: FastifyRequest,
  ) {
    return new ApiResult(await this.creditService.upload(id, request, query), SUCCESS.UPLOADED);
  }

  @Delete(CREDIT_API.DOCUMENT)
  @ApiDocs({ summary: SUMMARY.DELETE_FILE })
  async removeDocument(
    @Param(CREDIT_API.ID, uuidPipe) id: string,
    @Param(CREDIT_API.DOCUMENT_ID, uuidPipe) documentId: string,
  ) {
    return new ApiResult(await this.creditService.removeDocument(id, documentId), SUCCESS.DELETED);
  }

  @Post(CREDIT_API.NOTES)
  @ApiDocs({ summary: SUMMARY.NOTE, body: financeNoteSchema })
  async addNote(
    @Param(CREDIT_API.ID, uuidPipe) id: string,
    @Body(new ZodValidationPipe(financeNoteSchema)) dto: credit.FinanceNoteDto,
  ) {
    return new ApiResult(await this.creditService.addNote(id, dto), SUCCESS.SAVED);
  }
}
