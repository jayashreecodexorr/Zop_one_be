import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { splitRepeats, toSyncRow } from './inventory-record.util';
import type { SyncState } from './inventory-sync.types';
import { planRows } from './inventory-plan.util';

const AT = new Date('2026-12-01T00:00:00Z');
const LATER = new Date('2026-12-02T00:00:00Z');
const NOTHING: SyncState = { records: [], vehicles: [] };

const car = {
  id: 1,
  stock: 'A1',
  vin: '1FTFW5L85SFC46145',
  year: 2025,
  make: 'Ford',
  model: 'F 150',
};
const rowsOf = (...items: object[]) =>
  splitRepeats(items.map((payload, index) => toSyncRow({ index, payload }, {}, AT)));

/** What is saved after `item` came in as vehicle v1. */
const stateOf = (item: object, vehicle = {}): SyncState => {
  const row = toSyncRow({ index: 0, payload: item }, {}, AT);
  const { externalKey, payloadHash, sourceUpdatedAt, input } = row;
  return {
    records: [
      {
        externalKey,
        payloadHash,
        sourceUpdatedAt,
        status: 'saved',
        vehicleId: 'v1',
        processedAt: AT,
      },
    ],
    vehicles: [
      {
        id: 'v1',
        stockNumber: input?.stockNumber ?? '',
        vin: input?.vin ?? '',
        availability: 'in_stock',
        updatedAt: AT,
        ...vehicle,
      },
    ],
  };
};

const resultsOf = (state: SyncState, ...items: object[]) =>
  planRows(rowsOf(...items), state).outcomes.map(({ result }) => result);

void describe('planRows', () => {
  void it('creates a new vehicle and leaves the same data alone', () => {
    assert.deepEqual(resultsOf(NOTHING, car), ['created']);
    assert.deepEqual(resultsOf(stateOf(car), { ...car, days_in_stock: 5 }), ['unchanged']);
    assert.deepEqual(resultsOf(stateOf(car, { updatedAt: LATER }), car), ['updated']);
  });

  void it('follows the id of the source when the stock number changes', () => {
    const [update] = planRows(rowsOf({ ...car, stock: 'B2' }), stateOf(car)).updates;
    assert.equal(update?.id, 'v1');
    assert.equal(update?.stockNumber, 'B2');
  });

  void it('does not trust an id that now has another VIN', () => {
    const other = { ...car, stock: 'B2', vin: 'JTEABFAJ4S5013750' };
    assert.deepEqual(resultsOf(stateOf(car), other), ['created']);
  });

  void it('skips an older copy', () => {
    const state = stateOf({ ...car, updated_at: '2026-12-02 10:00:00' });
    const older = { ...car, price: 5, updated_at: '2026-12-01 10:00:00' };
    assert.deepEqual(resultsOf(state, older), ['skipped']);
  });

  void it('keeps a vehicle it cannot read, with the reason', () => {
    const { records, creates } = planRows(rowsOf({ foo: 'x' }, { stock: 'C3' }), NOTHING);
    assert.equal(creates.length, 0);
    assert.deepEqual(
      records.map(({ status, vehicleId }) => [status, vehicleId]),
      [
        ['failed', null],
        ['failed', null],
      ],
    );
  });

  void it('uses the last of two copies in one list', () => {
    const plan = planRows(rowsOf(car, { ...car, id: 2, price: 9 }), NOTHING);
    assert.deepEqual(
      plan.creates.map(({ input }) => input.advertisedPrice),
      [9],
    );
    assert.deepEqual(
      plan.records.map(({ row, status }) => [row.externalKey, status]),
      [
        ['id:2', 'saved'],
        ['id:1', 'failed'],
      ],
    );
  });
});
