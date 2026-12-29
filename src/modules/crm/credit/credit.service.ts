import { Injectable } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import { today } from '@common/utils/day.util';
import { decryptText } from '@common/utils/encryption.util';
import { NotesService } from '../notes/notes.service';
import { ReceiptsService } from '../receipts/receipts.service';
import { downPaymentReceived } from '../receipts/receipts.util';
import { AttachmentsService } from '../records/attachments.service';
import { RecordsService } from '../records/records.service';
import { invalid } from '../records/records.util';
import { toApplicantChange } from './applicant-change.util';
import { DEFAULT_CATEGORY, PRIMARY } from './credit.constants';
import {
  applicantStateOf,
  assertApplicant,
  assertCredit,
  creditStateOf,
} from './credit-rules.util';
import { CreditRepository } from './credit.repository';
import type {
  ApplicantRow,
  ApplicationRow,
  CreateApplicantDto,
  CreditDocumentDto,
  CreditTarget,
  FinanceNoteDto,
  RevealDto,
  RevealedValue,
  UpdateApplicantDto,
  UpdateCreditDto,
} from './credit.types';
import { toApplication } from './credit.util';

/** One application per lead. Every change answers with the whole application. */
@Injectable()
export class CreditService {
  constructor(
    private readonly creditRepository: CreditRepository,
    private readonly recordsService: RecordsService,
    private readonly attachmentsService: AttachmentsService,
    private readonly notesService: NotesService,
    private readonly receiptsService: ReceiptsService,
  ) {}

  async get(leadId: string) {
    await this.recordsService.lead(leadId);
    const row = await this.creditRepository.find(leadId);
    return row && this.present(row);
  }

  async start(leadId: string) {
    const lead = await this.recordsService.lead(leadId);
    if (!(await this.creditRepository.find(leadId))) {
      await this.creditRepository.start(lead, this.recordsService.stamp);
    }
    return this.present(await this.row(leadId));
  }

  async update(leadId: string, dto: UpdateCreditDto) {
    const row = await this.row(leadId);
    if (dto.lenderId && dto.lenderId !== row.lenderId) {
      await this.assertLender(dto.lenderId);
    }
    assertCredit(creditStateOf(row, dto));
    // The first receipt date stays on later edits
    const isReceived = dto.status === 'received' && !row.applicationDate && !dto.applicationDate;
    const change = isReceived ? { ...dto, applicationDate: today() } : dto;
    await this.creditRepository.update(row, change, this.target(row));
    return this.present(await this.row(leadId));
  }

  async addApplicant(leadId: string, dto: CreateApplicantDto) {
    const row = await this.row(leadId);
    assertApplicant(applicantStateOf({ role: dto.role }, dto));
    await this.assertLinks(dto, []);
    await this.creditRepository.saveApplicant(this.target(row), toApplicantChange(dto));
    return this.present(await this.row(leadId));
  }

  async updateApplicant(leadId: string, applicantId: string, dto: UpdateApplicantDto) {
    const row = await this.row(leadId);
    const applicant = this.applicantOf(row, applicantId);
    if (applicant.role === PRIMARY && dto.role) {
      throw invalid(MESSAGES.DETAIL.PRIMARY_APPLICANT);
    }
    assertApplicant(applicantStateOf(applicant, dto));
    await this.assertLinks(dto, [applicantId, row.id]);
    const isSameConsent = dto.consentStatus === applicant.consentStatus;
    const change = toApplicantChange(isSameConsent ? { ...dto, consentStatus: undefined } : dto);
    await this.creditRepository.saveApplicant(this.target(row), change, applicantId);
    return this.present(await this.row(leadId));
  }

  async removeApplicant(leadId: string, applicantId: string) {
    const row = await this.row(leadId);
    if (this.applicantOf(row, applicantId).role === PRIMARY) {
      throw invalid(MESSAGES.DETAIL.PRIMARY_APPLICANT);
    }
    await this.creditRepository.removeApplicant(this.target(row), applicantId);
    return this.present(await this.row(leadId));
  }

  async reveal(leadId: string, applicantId: string, { field }: RevealDto): Promise<RevealedValue> {
    const row = await this.row(leadId);
    const applicant = this.applicantOf(row, applicantId);
    const saved = field === 'sin' ? applicant.sin : applicant.licenceNumber;
    // A super admin's view may read the page, but never a private number
    if (!saved || !(await this.recordsService.canSeeCredit())) {
      throw new AppException(saved ? ERROR_CODE.FORBIDDEN : ERROR_CODE.NOT_FOUND);
    }
    await this.creditRepository.logReveal(this.target(row), field);
    return { value: decryptText(saved) };
  }

  async upload(leadId: string, request: FastifyRequest, dto: CreditDocumentDto) {
    const row = await this.row(leadId);
    const { applicantId, category = DEFAULT_CATEGORY } = dto;
    if (applicantId) {
      this.applicantOf(row, applicantId);
    }
    await this.attachmentsService.add(request, {
      leadId,
      category,
      recordType: applicantId ? 'applicant' : 'credit_application',
      recordId: applicantId ?? row.id,
    });
    return this.present(row);
  }

  async removeDocument(leadId: string, documentId: string) {
    const row = await this.row(leadId);
    await this.attachmentsService.remove(documentId, this.fileOwners(row));
    return this.present(row);
  }

  async addNote(leadId: string, { body }: FinanceNoteDto) {
    const row = await this.row(leadId);
    const note = { body, recordId: row.id, isPinned: false, mentionedUserIds: [] };
    await this.notesService.create(leadId, { ...note, recordType: 'credit_application' });
    return this.present(row);
  }

  private fileOwners({ id, applicants }: ApplicationRow): string[] {
    return [id, ...applicants.map((applicant) => applicant.id)];
  }

  private target(row: ApplicationRow): CreditTarget {
    return { leadId: row.leadId, applicationId: row.id, stamp: this.recordsService.stamp };
  }

  /** The application of a lead the user can see. */
  private async row(leadId: string): Promise<ApplicationRow> {
    await this.recordsService.lead(leadId);
    const row = await this.creditRepository.find(leadId);
    if (!row) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    return row;
  }

  private applicantOf({ applicants }: ApplicationRow, id: string): ApplicantRow {
    const applicant = applicants.find((item) => item.id === id);
    if (!applicant) {
      throw new AppException(ERROR_CODE.NOT_FOUND);
    }
    return applicant;
  }

  private async assertLender(id: string): Promise<void> {
    if (!(await this.creditRepository.isActiveLender(id))) {
      throw invalid(MESSAGES.DETAIL.LENDER_MISSING);
    }
  }

  private async assertLinks(dto: UpdateApplicantDto, fileOwners: string[]): Promise<void> {
    if (dto.customerId && !(await this.creditRepository.hasCustomer(dto.customerId))) {
      throw invalid(MESSAGES.DETAIL.CUSTOMER_MISSING);
    }
    await this.recordsService.assertFile(dto.consentEvidenceId, fileOwners);
  }

  private async present(row: ApplicationRow) {
    const [canSeeCredit, receipts, documents, notes, nameOf] = await Promise.all([
      this.recordsService.canSeeCredit(),
      this.receiptsService.rowsOf(row.leadId),
      this.attachmentsService.filesOf(this.fileOwners(row)),
      this.notesService.notesOf([row.id]),
      this.recordsService.nameOf([row.updatedBy]),
    ]);
    return toApplication(row, {
      canSeeCredit,
      documents,
      received: downPaymentReceived(receipts),
      notes: notes.get(row.id) ?? [],
      updatedBy: nameOf(row.updatedBy),
    });
  }
}
