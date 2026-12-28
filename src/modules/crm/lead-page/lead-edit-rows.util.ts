import type { LeadChanges } from './lead-change.util';
import { FIELD_LABELS } from './lead-page.constants';
import { ERROR_CODE, MESSAGES } from '@common/constants';
import { AppException } from '@common/utils/app.exception';
import type {
  EditContext,
  LeadState,
  TradeInDto,
  UpdateLeadDto,
  VehicleChoice,
} from './lead-page.types';

const vehicleKey = (vehicles: VehicleChoice[]): string =>
  vehicles
    .map(({ inventoryVehicleId, isPrimary }) => `${inventoryVehicleId}:${isPrimary}`)
    .sort()
    .join();

export const editVehicles = (
  lead: LeadState,
  { vehicles }: EditContext,
  changes: LeadChanges,
): string[] => {
  if (!vehicles || vehicleKey(vehicles) === vehicleKey(lead.vehicles)) {
    return [];
  }
  changes.also(async (tx, leadId) => {
    await tx.leadVehicle.deleteMany({ where: { leadId } });
    await tx.leadVehicle.createMany({ data: vehicles.map((vehicle) => ({ ...vehicle, leadId })) });
  });
  return [FIELD_LABELS.vehicles ?? 'vehicles'];
};

const sameTrade = (a: TradeInDto, b: TradeInDto): boolean =>
  a.vehicle === b.vehicle && a.tradeValue === b.tradeValue && a.payoffAmount === b.payoffAmount;

/** A changed trade-in needs the customer to agree again, unless isTradeAgreed comes with it. */
export const editTradeIn = (
  lead: LeadState,
  { tradeIn, isTradeAgreed }: Pick<UpdateLeadDto, 'tradeIn' | 'isTradeAgreed'>,
  changes: LeadChanges,
): string[] => {
  const trade = tradeIn === undefined ? lead.tradeIn : tradeIn;
  if (isTradeAgreed !== undefined && !trade) {
    throw new AppException(ERROR_CODE.INVALID_STATE, MESSAGES.DETAIL.NO_TRADE_IN);
  }
  const isChanged =
    tradeIn !== undefined &&
    !(tradeIn && lead.tradeIn ? sameTrade(tradeIn, lead.tradeIn) : !tradeIn && !lead.tradeIn);
  const isAgreed = isTradeAgreed ?? (isChanged ? false : lead.tradeIn?.isAgreed);
  if (isChanged) {
    changes.also((tx, leadId) =>
      tradeIn
        ? tx.tradeIn.upsert({
            where: { leadId },
            create: { ...tradeIn, isAgreed: !!isAgreed, leadId },
            update: { ...tradeIn, isAgreed: !!isAgreed },
          })
        : tx.tradeIn.deleteMany({ where: { leadId } }),
    );
    return [FIELD_LABELS.tradeIn ?? 'trade-in'];
  }
  if (isTradeAgreed === undefined || isTradeAgreed === lead.tradeIn?.isAgreed) {
    return [];
  }
  changes.also((tx, leadId) =>
    tx.tradeIn.update({ where: { leadId }, data: { isAgreed: isTradeAgreed } }),
  );
  return [FIELD_LABELS.isAgreed ?? 'trade-in agreement'];
};

/** A new pinned note replaces the old one (kept, unpinned); an empty note only unpins. */
export const editNote = (
  lead: LeadState,
  note: UpdateLeadDto['note'],
  { actorId }: EditContext,
  changes: LeadChanges,
): void => {
  if (note === undefined || note === (lead.notes[0]?.body ?? null)) {
    return;
  }
  changes.also(async (tx, leadId) => {
    await tx.leadNote.updateMany({ where: { leadId, isPinned: true }, data: { isPinned: false } });
    if (note) {
      await tx.leadNote.create({ data: { leadId, authorId: actorId, body: note, isPinned: true } });
    }
  });
  if (note) {
    changes.notePinned();
  }
};
