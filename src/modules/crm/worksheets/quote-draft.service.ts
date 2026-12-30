import { Injectable } from '@nestjs/common';
import { MESSAGES } from '@common/constants';
import { today } from '@common/utils/day.util';
import { omitKeys } from '@common/utils/object.util';
import { AppraisalsService } from '../appraisals/appraisals.service';
import { moneyOf } from '../appraisals/appraisals.util';
import { LeadOptionsService } from '../lead-options/lead-options.service';
import { invalid } from '../records/records.util';
import { paymentSchedule, quoteTotals } from './quote-math.util';
import { valuesOf } from './version-values.util';
import { TaxProfilesRepository } from './tax-profiles.repository';
import { WorksheetsRepository } from './worksheets.repository';
import type {
  CreateWorksheetDto,
  OptionDto,
  UpdateVersionDto,
  VersionData,
  VersionRow,
  VersionTarget,
} from './worksheets.types';

const { DETAIL } = MESSAGES;

/** Builds the numbers of a draft from the body, the version before it and the live records. */
@Injectable()
export class QuoteDraftService {
  constructor(
    private readonly worksheetsRepository: WorksheetsRepository,
    private readonly taxProfilesRepository: TaxProfilesRepository,
    private readonly appraisalsService: AppraisalsService,
    private readonly leadOptions: LeadOptionsService,
  ) {}

  /** Version 1: the advertised price and the purchase type the customer prefers. */
  async first({ lead, interest }: VersionTarget, dto: CreateWorksheetDto): Promise<VersionData> {
    const price = interest.vehicle?.advertisedPrice ?? 0;
    return this.build(lead.id, price, {
      purchaseType: lead.purchaseType === 'cash' ? 'cash' : 'finance',
      sellingPrice: price,
      ...dto,
    });
  }

  /** The saved values with the changes over them; the trade is read again from its appraisal. */
  async next(row: VersionRow, dto: UpdateVersionDto): Promise<VersionData> {
    return this.build(row.worksheet.leadId, row.advertisedPrice.toNumber(), {
      ...valuesOf(row),
      ...omitKeys(dto, 'rowVersion'),
    });
  }

  private async build(
    leadId: string,
    advertisedPrice: number,
    values: CreateWorksheetDto,
  ): Promise<VersionData> {
    const { purchaseType = 'finance', sellingPrice = 0, licensing = 0, downPayment = 0 } = values;
    const { appraisalId = null, taxProfileId = null, expiresOn = null, lines = [] } = values;
    const options = purchaseType === 'finance' ? (values.options ?? []) : [];
    const selectedOption = options.length ? (values.selectedOption ?? null) : null;
    this.assertChoices(expiresOn, options, selectedOption);
    await this.assertLenders(options);
    await this.leadOptions.assertChoices({
      product: lines.flatMap(({ productId }) => productId ?? []),
    });
    const columns = {
      purchaseType,
      creditApplicationId: await this.worksheetsRepository.creditIdOf(leadId),
      advertisedPrice,
      sellingPrice,
      appraisalId,
      ...(await this.tradeOf(leadId, appraisalId)),
      taxProfileId,
      ...(await this.taxOf(taxProfileId)),
      licensing,
      downPayment,
      expiresOn,
    };
    const hasTrade = appraisalId !== null;
    const { amountFinanced } = quoteTotals({ ...columns, lines, hasTrade, depositReceived: 0 });
    if (options.length && amountFinanced === null) {
      throw invalid(DETAIL.QUOTE_PAYOFF);
    }
    const principal = Math.max(amountFinanced ?? 0, 0);
    return {
      columns,
      lines,
      options: options.map((option) => ({ ...option, ...paymentSchedule(principal, option) })),
      selectedOption,
    };
  }

  private assertChoices(
    expiresOn: Date | null,
    options: OptionDto[],
    selectedOption: number | null,
  ): void {
    if (expiresOn && expiresOn < today()) {
      throw invalid(DETAIL.QUOTE_EXPIRY);
    }
    if (selectedOption !== null && !options[selectedOption]) {
      throw invalid(DETAIL.QUOTE_OPTION);
    }
  }

  private async tradeOf(leadId: string, appraisalId: string | null) {
    if (!appraisalId) {
      return { tradeValue: null, payoffAmount: null };
    }
    const rows = await this.appraisalsService.rowsOf(leadId);
    const row = rows.find(({ id, typeCode }) => id === appraisalId && typeCode === 'trade');
    const money = row && moneyOf(row);
    if (!money || money.acceptedValue === null) {
      throw invalid(DETAIL.QUOTE_TRADE);
    }
    return { tradeValue: money.acceptedValue, payoffAmount: money.totalPayoff };
  }

  private async taxOf(id: string | null) {
    const profile = id ? await this.taxProfilesRepository.find(id) : null;
    if (id && !profile) {
      throw invalid(DETAIL.QUOTE_TAX);
    }
    return {
      taxRatePercent: profile?.ratePercent.toNumber() ?? null,
      hasTradeCredit: profile?.hasTradeCredit ?? false,
    };
  }

  private async assertLenders(options: OptionDto[]): Promise<void> {
    const ids = [...new Set(options.flatMap(({ lenderId }) => lenderId ?? []))];
    if (ids.length && (await this.worksheetsRepository.countLenders(ids)) < ids.length) {
      throw invalid(DETAIL.LENDER_MISSING);
    }
  }
}
