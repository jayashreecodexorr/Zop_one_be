import { today } from '@common/utils/day.util';
import {
  CALCULATION_PROFILES,
  CHARGE_TYPES,
  FREQUENCIES,
  PRODUCT_CATEGORIES,
  TAX_CODES,
  TERMS_SOURCES,
} from './worksheets.constants';
import type { CreateWorksheetDto, VersionRow } from './worksheets.types';

/** The saved text as one of the known choices. */
const choice = <T extends string>(choices: readonly T[], value: string | null): T | null =>
  choices.find((item) => item === value) ?? null;

/** What a saved version holds, in the shape of the body that would create it. */
export const valuesOf = (row: VersionRow): CreateWorksheetDto => {
  const selected = row.options.findIndex(({ id }) => id === row.paymentOptionId);
  return {
    purchaseType: row.purchaseType === 'cash' ? 'cash' : 'finance',
    sellingPrice: row.sellingPrice.toNumber(),
    appraisalId: row.appraisalId,
    taxProfileId: row.taxProfileId,
    licensing: row.licensing.toNumber(),
    downPayment: row.downPayment.toNumber(),
    expiresOn: row.expiresOn && row.expiresOn >= today() ? row.expiresOn : null,
    lines: row.lines.map((line) => ({
      chargeType: choice(CHARGE_TYPES, line.chargeType) ?? 'other_fees',
      category: choice(PRODUCT_CATEGORIES, line.category),
      productId: line.productId,
      label: line.label,
      isSelected: line.isSelected,
      amount: line.amount?.toNumber() ?? null,
      taxCode: choice(TAX_CODES, line.taxCode),
    })),
    options: row.options.map((option) => ({
      lenderId: option.lenderId,
      termsSource: choice(TERMS_SOURCES, option.termsSource) ?? 'estimate',
      ratePercent: option.ratePercent.toNumber(),
      termMonths: option.termMonths,
      frequency: choice(FREQUENCIES, option.frequency) ?? 'monthly',
      calculationProfileId: choice(CALCULATION_PROFILES, option.calculationProfileId) ?? 'standard',
    })),
    selectedOption: selected < 0 ? null : selected,
  };
};
