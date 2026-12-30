import { Injectable } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { today } from '@common/utils/day.util';
import { LeadOptionsService } from '../lead-options/lead-options.service';
import { NotesService } from '../notes/notes.service';
import { AttachmentsService } from '../records/attachments.service';
import { RecordsService } from '../records/records.service';
import { invalid, refuse } from '../records/records.util';
import { AppraisalsRepository } from './appraisals.repository';
import type {
  AppraisalDocumentDto,
  AppraisedFields,
  AppraisalNoteDto,
  AppraisalPhotoDto,
  AppraisalRow,
  CreateAppraisalDto,
  CreateOfferDto,
  UpdateAppraisalDto,
  UpdateOfferDto,
} from './appraisals.types';
import { assertLiens, toAppraisal } from './appraisals.util';

const { DETAIL } = MESSAGES;

/** One appraisal per customer vehicle. Every change answers with the whole appraisal. */
@Injectable()
export class AppraisalsService {
  constructor(
    private readonly appraisalsRepository: AppraisalsRepository,
    private readonly recordsService: RecordsService,
    private readonly attachmentsService: AttachmentsService,
    private readonly notesService: NotesService,
    private readonly leadOptions: LeadOptionsService,
  ) {}

  async list(leadId: string) {
    await this.recordsService.lead(leadId);
    return this.present(await this.appraisalsRepository.list(leadId));
  }

  /** Appraisals of a lead the caller has already checked, for its quotes. */
  rowsOf(leadId: string): Promise<AppraisalRow[]> {
    return this.appraisalsRepository.list(leadId);
  }

  async create(leadId: string, dto: CreateAppraisalDto) {
    const lead = await this.recordsService.lead(leadId);
    await this.assertLinks(dto);
    this.assertMarket(dto.marketLow, dto.marketHigh);
    const id = await this.appraisalsRepository.create(lead, dto, this.recordsService.stamp);
    return this.one(id);
  }

  async update(id: string, dto: UpdateAppraisalDto) {
    const row = await this.row(id);
    const next = { ...row, ...dto };
    await this.assertLinks(dto);
    this.assertMarket(
      dto.marketLow === undefined ? row.marketLow?.toNumber() : dto.marketLow,
      dto.marketHigh === undefined ? row.marketHigh?.toNumber() : dto.marketHigh,
    );
    if (dto.statusCode === 'accepted' && !row.offers.some((o) => o.response === 'accepted')) {
      throw invalid(DETAIL.APPRAISAL_ACCEPTED);
    }
    if (dto.statusCode === 'appraised') {
      this.assertAppraised(next);
    }
    if (dto.liens) {
      assertLiens(dto.liens);
      const owners = [id, ...row.liens.map((lien) => lien.id)];
      for (const { payoffStatementId } of dto.liens) {
        await this.recordsService.assertFile(payoffStatementId, owners);
      }
    }
    await this.appraisalsRepository.update(row, dto, this.recordsService.stamp);
    return this.one(id);
  }

  async addOffer(id: string, dto: CreateOfferDto) {
    const row = await this.row(id);
    if (!row.typeCode) {
      throw invalid(DETAIL.APPRAISAL_TYPE);
    }
    this.assertAnswer(row, dto.response, dto.expiresOn);
    await this.appraisalsRepository.addOffer(row, dto, this.recordsService.stamp);
    return this.one(id);
  }

  async updateOffer(id: string, offerId: string, dto: UpdateOfferDto) {
    const row = await this.row(id);
    const offer = row.offers.find((item) => item.id === offerId);
    if (!offer) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    if (dto.response !== offer.response) {
      this.assertAnswer(row, dto.response, offer.expiresOn);
    }
    await this.appraisalsRepository.updateOffer(row, offer, dto, this.recordsService.stamp);
    return this.one(id);
  }

  async addPhoto(id: string, request: FastifyRequest, { viewCode }: AppraisalPhotoDto) {
    const row = await this.row(id);
    const category = viewCode === 'damage' ? 'damage_photo' : 'vehicle_photo';
    const target = { leadId: row.leadId, recordType: 'appraisal' as const, recordId: id, category };
    const file = await this.attachmentsService.add(request, target, true);
    await this.appraisalsRepository.addPhoto(row, file.id, viewCode, this.recordsService.actorId);
    return this.one(id);
  }

  async addDocument(id: string, request: FastifyRequest, { category }: AppraisalDocumentDto) {
    const { leadId } = await this.row(id);
    const target = { leadId, recordType: 'appraisal' as const, recordId: id, category };
    const file = await this.attachmentsService.add(request, target);
    await this.appraisalsRepository.linkDocument(id, category, file.id);
    return this.one(id);
  }

  async removeDocument(id: string, documentId: string) {
    const { liens } = await this.row(id);
    await this.attachmentsService.remove(documentId, [id, ...liens.map((lien) => lien.id)]);
    return this.one(id);
  }

  async addNote(id: string, { body }: AppraisalNoteDto) {
    const { leadId } = await this.row(id);
    const note = { body, recordId: id, isPinned: false, mentionedUserIds: [] };
    await this.notesService.create(leadId, { ...note, recordType: 'appraisal' });
    return this.one(id);
  }

  /** Accepting needs the VIN and an offer that is still valid. */
  private assertAnswer(
    { vin }: AppraisalRow,
    response: string | undefined,
    expiresOn: Date | null,
  ) {
    if (response !== 'accepted') {
      return;
    }
    if (!vin) {
      throw invalid(DETAIL.APPRAISAL_VIN);
    }
    if (expiresOn && expiresOn < today()) {
      throw refuse(DETAIL.OFFER_EXPIRED);
    }
  }

  private async assertLinks({ appraiserId, sourceId, featureIds }: CreateAppraisalDto) {
    await this.recordsService.assertMembers([appraiserId]);
    await this.leadOptions.assertChoices({ lead_source: sourceId, vehicle_feature: featureIds });
  }

  private assertAppraised(next: AppraisedFields) {
    const { year, make, model, odometerKm, appraiserId, appraisalDate } = next;
    const needed = [year, make, model, odometerKm, appraiserId, appraisalDate];
    if (needed.some((value) => value === null || value === undefined)) {
      throw invalid(DETAIL.APPRAISAL_VEHICLE);
    }
  }

  private assertMarket(low?: number | null, high?: number | null): void {
    if (typeof low === 'number' && typeof high === 'number' && low > high) {
      throw invalid(DETAIL.MARKET_RANGE);
    }
  }

  /** An appraisal of a lead the user can see. */
  private async row(id: string): Promise<AppraisalRow> {
    const row = await this.appraisalsRepository.find(id);
    if (!row) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    await this.recordsService.lead(row.leadId);
    return row;
  }

  private async one(id: string) {
    const [appraisal] = await this.present([await this.row(id)]);
    return appraisal;
  }

  private async present(rows: AppraisalRow[]) {
    const ids = rows.flatMap(({ id, liens }) => [id, ...liens.map((lien) => lien.id)]);
    const people = rows.flatMap(({ appraiserId, offers }) => [
      appraiserId,
      ...offers.map(({ createdBy }) => createdBy),
    ]);
    const [files, notes, nameOf] = await Promise.all([
      this.attachmentsService.filesOf(ids),
      this.notesService.notesOf(ids),
      this.recordsService.nameOf(people),
    ]);
    return rows.map((row) => toAppraisal(row, { files, notes, nameOf }));
  }
}
