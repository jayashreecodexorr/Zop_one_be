import { OWN_ID } from './inventory-record.util';
import { planRow } from './inventory-row-plan.util';
import type { SplitRows, SyncPlan, SyncState } from './inventory-sync.types';
import { SYNC_MESSAGE } from './partner.constants';

/** Repeats change no vehicle; one with its own id is kept with the reason. */
const addRepeats = (plan: SyncPlan, { rows, repeats }: SplitRows): void => {
  const keys = new Set(rows.map(({ externalKey }) => externalKey));
  for (const row of repeats) {
    plan.outcomes.push({ row, result: 'skipped', message: null });
    if (keys.has(row.externalKey)) {
      continue;
    }
    keys.add(row.externalKey);
    if (row.externalKey.startsWith(OWN_ID)) {
      const message = SYNC_MESSAGE.SAME_VEHICLE;
      plan.records.push({ row, vehicleId: null, status: 'failed', message });
    } else {
      plan.staleKeys.push(row.externalKey);
    }
  }
};

/** What to save for the rows. Forced rows are read again even when nothing in them changed. */
export const planRows = (split: SplitRows, state: SyncState, isForced = false): SyncPlan => {
  const plan: SyncPlan = { creates: [], updates: [], records: [], staleKeys: [], outcomes: [] };
  for (const row of split.rows) {
    const { result, message = null, create, update } = planRow(row, state, isForced);
    plan.outcomes.push({ row, result, message });
    if (create) {
      plan.creates.push(create);
    }
    if (update) {
      plan.updates.push(update);
    }
    if (result !== 'skipped' && result !== 'unchanged') {
      const vehicleId = create?.id ?? update?.id ?? null;
      plan.records.push({ row, vehicleId, status: message ? 'failed' : 'saved', message });
    }
  }
  addRepeats(plan, split);
  return plan;
};
