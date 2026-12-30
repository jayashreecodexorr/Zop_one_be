import { MESSAGES } from '@common/constants';
import { today, toDay } from '@common/utils/day.util';
import { omitKeys } from '@common/utils/object.util';
import { roundCents } from '../receipts/receipts.util';
import { invalid } from '../records/records.util';
import type {
  AppraisalLookups,
  AppraisalMoney,
  AppraisalRow,
  LienDto,
  LienPayoff,
} from './appraisals.types';

const { DETAIL } = MESSAGES;

/** A payoff counts only while its statement is valid; one open row leaves the total unknown. */
export const totalPayoff = (liens: LienPayoff[]): number | null => {
  const amounts = liens.map(({ verificationStatus, payoffAmount, payoffValidUntil }) => {
    if (verificationStatus === 'no_lien') {
      return 0;
    }
    const isCurrent = !!payoffValidUntil && payoffValidUntil >= today();
    return verificationStatus === 'verified' && isCurrent ? payoffAmount : null;
  });
  if (!amounts.length || amounts.includes(null)) {
    return null;
  }
  return roundCents(amounts.reduce<number>((sum, amount) => sum + (amount ?? 0), 0));
};

export const moneyOf = ({
  offers,
  liens,
}: Pick<AppraisalRow, 'offers' | 'liens'>): AppraisalMoney => {
  const accepted =
    offers.find(({ response }) => response === 'accepted')?.amount.toNumber() ?? null;
  const payoff = totalPayoff(
    liens.map((lien) => ({ ...lien, payoffAmount: lien.payoffAmount?.toNumber() ?? null })),
  );
  return {
    acceptedValue: accepted,
    totalPayoff: payoff,
    netEquity: accepted === null || payoff === null ? null : roundCents(accepted - payoff),
  };
};

export const assertLiens = (liens: LienDto[]): void => {
  for (const lien of liens) {
    const { ownershipStatus, verificationStatus } = lien;
    if (['financed', 'leased'].includes(ownershipStatus) && !lien.lenderName) {
      throw invalid(DETAIL.LIEN_LENDER);
    }
    if (verificationStatus === 'no_lien' && ownershipStatus !== 'owned_outright') {
      throw invalid(DETAIL.LIEN_CLEAR);
    }
    const { payoffAmount, payoffValidUntil, payoffStatementId } = lien;
    const isProven = payoffAmount !== null && payoffValidUntil && payoffStatementId;
    if (verificationStatus === 'verified' && !isProven) {
      throw invalid(DETAIL.LIEN_VERIFY);
    }
  }
};

export const toAppraisal = (row: AppraisalRow, { files, notes, nameOf }: AppraisalLookups) => {
  const urls = new Map(files.map(({ id, url }) => [id, url]));
  const urlOf = (id: string | null) => (id && urls.get(id)) || null;
  const photoIds = new Set(row.photos.map(({ attachmentId }) => attachmentId));
  const owners = new Set([row.id, ...row.liens.map(({ id }) => id)]);
  return {
    ...omitKeys(row, 'dealerId', 'createdBy', 'updatedBy', 'carfaxDocumentId', 'lead'),
    customerId: row.lead.customerId,
    ...moneyOf(row),
    appraisalDate: toDay(row.appraisalDate),
    appraiserName: row.appraiserId && nameOf(row.appraiserId),
    photos: row.photos.flatMap(({ attachmentId }) => urlOf(attachmentId) ?? []),
    photoItems: row.photos.map(({ attachmentId, viewCode, position }) => ({
      id: attachmentId,
      viewCode,
      position,
      url: urlOf(attachmentId),
    })),
    liens: row.liens.map((lien) => ({
      ...omitKeys(lien, 'dealerId', 'appraisalId', 'createdBy', 'updatedBy', 'position'),
      payoffValidUntil: toDay(lien.payoffValidUntil),
      isPayoffExpired: !!lien.payoffValidUntil && lien.payoffValidUntil < today(),
    })),
    offers: row.offers.map((offer) => ({
      ...omitKeys(offer, 'dealerId', 'appraisalId', 'createdBy', 'updatedBy'),
      expiresOn: toDay(offer.expiresOn),
      isExpired: !!offer.expiresOn && offer.expiresOn < today(),
      offeredBy: nameOf(offer.createdBy),
      offeredAt: offer.createdAt,
    })),
    inspectionUrl: urlOf(row.inspectionReportId),
    carfaxReport: row.carfaxReport ?? urlOf(row.carfaxDocumentId),
    documents: files.filter(({ id, recordId }) => owners.has(recordId) && !photoIds.has(id)),
    notes: notes.get(row.id) ?? [],
  };
};
