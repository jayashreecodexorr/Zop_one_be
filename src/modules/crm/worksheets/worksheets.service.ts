import { Injectable } from '@nestjs/common';
import { ERROR_CODE, MESSAGES, PERMISSION } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { today } from '@common/utils/day.util';
import { ReceiptsService } from '../receipts/receipts.service';
import { RecordsService } from '../records/records.service';
import { invalid, refuse } from '../records/records.util';
import { QuoteDraftService } from './quote-draft.service';
import { STATUS_FROM } from './worksheets.constants';
import { WorksheetsRepository } from './worksheets.repository';
import type {
  ConvertDto,
  CreateWorksheetDto,
  UpdateVersionDto,
  VersionData,
  VersionRow,
  VersionStatusDto,
} from './worksheets.types';
import { inputOf, toVersion } from './worksheets.util';

const { DETAIL } = MESSAGES;

/** Quotes of a vehicle of interest. A version that was presented keeps its numbers for good. */
@Injectable()
export class WorksheetsService {
  constructor(
    private readonly worksheetsRepository: WorksheetsRepository,
    private readonly quoteDraft: QuoteDraftService,
    private readonly recordsService: RecordsService,
    private readonly receiptsService: ReceiptsService,
  ) {}

  async listOf(vehicleInterestId: string) {
    const interest = await this.interest(vehicleInterestId);
    return this.versionsOf(interest.leadId, [vehicleInterestId]);
  }

  /** Versions of the vehicles of a lead the caller has already checked, the newest first. */
  async versionsOf(leadId: string, vehicleInterestIds: string[]) {
    return this.present(leadId, await this.worksheetsRepository.versionsOf(vehicleInterestIds));
  }

  async get(id: string) {
    const rows = await this.rows(id);
    return this.present(rows[0]?.worksheet.leadId ?? '', rows);
  }

  async create(vehicleInterestId: string, dto: CreateWorksheetDto) {
    const interest = await this.interest(vehicleInterestId);
    const lead = await this.recordsService.lead(interest.leadId);
    const target = { lead, interest, stamp: this.recordsService.stamp };
    const data = await this.quoteDraft.first(target, dto);
    return this.get(await this.worksheetsRepository.create(target, data));
  }

  async revise(id: string, dto: CreateWorksheetDto) {
    const [latest] = await this.rows(id);
    if (!latest || latest.status === 'draft') {
      throw refuse(DETAIL.QUOTE_DRAFT_OPEN);
    }
    this.assertNoDeal(latest);
    const data = await this.quoteDraft.next(latest, dto);
    await this.worksheetsRepository.revise(latest, data, this.recordsService.stamp);
    return this.get(id);
  }

  async update(versionId: string, dto: UpdateVersionDto) {
    const row = await this.version(versionId);
    if (row.status !== 'draft') {
      throw refuse(DETAIL.QUOTE_LOCKED);
    }
    const data = await this.quoteDraft.next(row, dto);
    const { stamp } = this.recordsService;
    await this.worksheetsRepository.update(row, data, stamp, dto.rowVersion ?? row.rowVersion);
    return this.one(versionId);
  }

  async setStatus(versionId: string, { status, responseNotes }: VersionStatusDto) {
    const row = await this.version(versionId);
    this.assertNoDeal(row);
    const from: readonly string[] = STATUS_FROM[status];
    if (!from.includes(row.status)) {
      throw refuse(DETAIL.QUOTE_STATUS);
    }
    if (status === 'approved') {
      await this.recordsService.assertCan(PERMISSION.QUOTES_APPROVE);
    }
    const data = {
      ...(responseNotes === undefined ? {} : { responseNotes }),
      ...(await this.columnsFor(row, status)),
    };
    await this.worksheetsRepository.setStatus(row, status, data, this.recordsService.stamp);
    return this.one(versionId);
  }

  async convert(id: string, { dealId }: ConvertDto) {
    const [latest] = await this.rows(id);
    // A retry gets the deal that was saved first
    if (latest && !latest.worksheet.dealId) {
      if (latest.status !== 'accepted') {
        throw refuse(DETAIL.QUOTE_ACCEPTED);
      }
      await this.worksheetsRepository.convert(latest, dealId, this.recordsService.stamp);
    }
    return this.get(id);
  }

  private async columnsFor(
    row: VersionRow,
    status: VersionStatusDto['status'],
  ): Promise<Partial<VersionData['columns']>> {
    const now = new Date();
    if (status === 'approved') {
      return { approvedAt: now, approvedBy: this.recordsService.actorId };
    }
    if (status === 'accepted' || status === 'declined') {
      if (status === 'accepted' && row.expiresOn && row.expiresOn < today()) {
        throw refuse(DETAIL.OFFER_EXPIRED);
      }
      return { respondedAt: now };
    }
    return status === 'presented' ? this.freeze(row, now) : {};
  }

  /** Presenting copies the vehicle and the deposit into the version, so nothing changes it later. */
  private async freeze(row: VersionRow, now: Date): Promise<Partial<VersionData['columns']>> {
    if (!row.taxProfileId) {
      throw invalid(DETAIL.QUOTE_TAX);
    }
    if (row.purchaseType === 'finance' && !row.paymentOptionId) {
      throw invalid(DETAIL.QUOTE_OPTION);
    }
    const { leadId, vehicleInterestId } = row.worksheet;
    const { vehicle, name } = await this.interest(vehicleInterestId);
    const receipts = await this.receiptsService.rowsOf(leadId);
    return {
      presentedAt: now,
      depositReceived: inputOf(row, receipts).depositReceived,
      vehicleSnapshot: {
        name,
        stockNumber: vehicle?.stockNumber ?? null,
        vin: vehicle?.vin ?? null,
        year: vehicle?.year ?? null,
        make: vehicle?.make ?? null,
        model: vehicle?.model ?? null,
        trim: vehicle?.trim ?? null,
        odometerKm: vehicle?.odometerKm ?? null,
      },
    };
  }

  private assertNoDeal({ worksheet }: VersionRow): void {
    if (worksheet.dealId) {
      throw refuse(DETAIL.QUOTE_CONVERTED);
    }
  }

  private async interest(id: string) {
    const interest = await this.worksheetsRepository.findInterest(id);
    if (!interest) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    await this.recordsService.lead(interest.leadId);
    return interest;
  }

  private async rows(worksheetId: string): Promise<VersionRow[]> {
    const rows = await this.worksheetsRepository.versionsOfWorksheet(worksheetId);
    if (!rows[0]) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    await this.recordsService.lead(rows[0].worksheet.leadId);
    return rows;
  }

  private async version(id: string): Promise<VersionRow> {
    const row = await this.worksheetsRepository.findVersion(id);
    if (!row) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    await this.recordsService.lead(row.worksheet.leadId);
    return row;
  }

  private async one(versionId: string) {
    const row = await this.version(versionId);
    const [version] = await this.present(row.worksheet.leadId, [row]);
    return version;
  }

  private async present(leadId: string, rows: VersionRow[]) {
    const people = rows.flatMap(({ createdBy, approvedBy }) => [createdBy, approvedBy]);
    const [receipts, nameOf] = await Promise.all([
      this.receiptsService.rowsOf(leadId),
      this.recordsService.nameOf(people),
    ]);
    return rows.map((row) => toVersion(row, receipts, nameOf));
  }
}
