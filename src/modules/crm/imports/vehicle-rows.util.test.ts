import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { VehicleRef } from './imports.types';
import { newerRowsOf, vehicleMatcher } from './vehicle-rows.util';

const VIN = '1HGCM82633A004352';
const input = (stockNumber: string, vin = '') => ({ stockNumber, vin });
const saved = (stockNumber: string, vin = ''): VehicleRef => ({
  id: stockNumber,
  stockNumber,
  vin,
  availability: 'in_stock',
  year: 2024,
  make: 'Honda',
  model: 'Civic',
  trim: '',
});

void test('the last row of a stock number or VIN is used', () => {
  const inputs = [input('A1', VIN), input('B2'), input('a1'), null, input('C3', VIN)];
  const records = inputs.map((_, index) => ({ row: index + 2 }));
  assert.deepEqual([...newerRowsOf(records, inputs)], [[2, 4]]);
});

void test('a vehicle is found by its stock number in any case, then by VIN', () => {
  const match = vehicleMatcher([saved('A1'), saved('OLD', VIN)]);
  assert.deepEqual(match(input('a1')).existing?.id, 'A1');
  const moved = match(input('NEW', VIN));
  assert.equal(moved.existing?.id, 'OLD');
  assert.equal(moved.stockNumber, 'NEW');
  assert.equal(match(input(VIN, VIN)).stockNumber, undefined);
  assert.equal(match(input('X9')).existing, undefined);
});
