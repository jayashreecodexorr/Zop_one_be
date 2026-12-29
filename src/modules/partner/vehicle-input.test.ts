import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { vehicleList } from './partner-inventory.util';
import { toVehicleInput } from './vehicle-input.util';

const PHOTO = 'https://pictures.example.com/a';

/** The shape of a real DMS answer, with its photo list cut off in the last link. */
const dmsVehicle = {
  inventory_id: '90',
  vin: 'JTEABFAJ4S5013750',
  stock_no: 'UT013750',
  stock_date: '2026-10-02',
  status: 'Instock',
  sub_status: 'Available For Sale',
  vehicle_type: 'Used',
  year: '2025',
  make: 'Toyota',
  model: 'Land Cruiser',
  trim: '4DR RWD',
  body_type: null,
  door: '4 Door',
  engine: '4 Cylinder Engine',
  litres: '4 Cylinder Engine',
  passengers: '5 Seater',
  odometer: '25077',
  km_miles: 'KM',
  price: '78995.00',
  hide_price: '0',
  special_price_on: '0',
  special_price: '0.00',
  financing_on: '1',
  custom_features: '["ABS"," Sunroof"," ABS"]',
  updated_at: '2026-10-02 07:31:06',
  deleted_at: null,
  days_in_stock: '88',
  search_keyword: '2025 toyota',
  image_urls: `${PHOTO}/1.jpg; ${PHOTO}/2.jpg; ${PHOTO}/3_cc29b693-e`,
};

void describe('toVehicleInput', () => {
  void it('reads a DMS vehicle with its own field names', () => {
    const input = toVehicleInput(dmsVehicle);
    assert.ok(input);
    assert.equal(input.stockNumber, 'UT013750');
    assert.equal(input.advertisedPrice, 78995);
    assert.equal(input.availability, 'in_stock');
    assert.equal(input.condition, 'used');
    assert.equal(input.odometerKm, 25077);
    assert.equal(input.stockedAt?.toISOString(), '2026-10-02T00:00:00.000Z');
    assert.deepEqual([input.seats, input.doors, input.cylinders], [5, 4, 4]);
    assert.equal(input.displacement, undefined);
    assert.equal(input.specialPrice, null);
    assert.equal(input.isPriceHidden, false);
    assert.equal(input.hasFinancing, true);
    assert.deepEqual(input.features, ['ABS', 'Sunroof']);
    assert.deepEqual(input.photos, [`${PHOTO}/1.jpg`, `${PHOTO}/2.jpg`]);
    assert.deepEqual(input.extraDetails, [{ key: 'search_keyword', value: '2025 toyota' }]);
  });

  void it('reads nested objects and objects with a name', () => {
    const input = toVehicleInput({
      id: 7,
      vehicle: { VIN: '1ftfw5l85sfc46145', make: { id: 3, name: 'Ford' }, model: 'F 150' },
      pricing: { sellingPrice: '$32,000.00' },
      odometer: '10,000 mi',
      media: { images: [{ url: `${PHOTO}/1.jpg` }, { url: 'javascript:alert(1)' }] },
      isNew: true,
      type: 'New',
      engine: '3.5L V6',
    });
    assert.ok(input);
    assert.equal(input.vin, '1FTFW5L85SFC46145');
    assert.equal(input.stockNumber, input.vin);
    assert.equal(input.make, 'Ford');
    assert.equal(input.advertisedPrice, 32000);
    assert.equal(input.odometerKm, 16093);
    assert.equal(input.condition, 'new');
    assert.deepEqual([input.displacement, input.cylinders], [3.5, 6]);
    assert.deepEqual(input.photos, [`${PHOTO}/1.jpg`]);
  });

  void it('uses the mapping of the source before the known names', () => {
    const item = { ref: 'A1', price: 1, money: { amount_due: '20000' }, status: 'Sale pending' };
    const mapping = { stockNumber: 'ref', advertisedPrice: 'money.amount_due' };
    assert.equal(toVehicleInput(item), null);
    const input = toVehicleInput(item, mapping);
    assert.equal(input?.stockNumber, 'A1');
    assert.equal(input?.advertisedPrice, 20000);
    assert.equal(input?.availability, 'reserved');
    assert.deepEqual(input?.extraDetails, [{ key: 'price', value: '1' }]);
  });

  void it('does not take a placeholder as a VIN', () => {
    assert.equal(toVehicleInput({ vin: 'N/A', make: 'Ford' }), null);
    assert.equal(toVehicleInput({ stock: '5', vin: 'TBD' })?.vin, '');
    assert.equal(toVehicleInput('text'), null);
  });

  void it('reads sold, deleted and unknown statuses', () => {
    const statusOf = (fields: object) => toVehicleInput({ stock: '5', ...fields })?.availability;
    assert.equal(statusOf({ status: 'Sold' }), 'sold');
    assert.equal(statusOf({ status: 'Unsold' }), 'in_stock');
    assert.equal(statusOf({ status: 'Frontline' }), 'in_stock');
    assert.equal(statusOf({ status: 'Active', deleted_at: '2026-10-02 07:31:06' }), 'unavailable');
    assert.equal(statusOf({}), undefined);
  });
});

void describe('vehicleList', () => {
  void it('finds the list in any wrapper', () => {
    const car = { vin: 'JTEABFAJ4S5013750', photos: [{ url: PHOTO }] };
    assert.deepEqual(vehicleList([car]), [car]);
    assert.deepEqual(vehicleList({ header: 'All', inventory: [car] }), [car]);
    assert.deepEqual(vehicleList({ response: { data: { cars: [car] } } }), [car]);
    assert.deepEqual(vehicleList(car), [car]);
    assert.throws(() => vehicleList({ message: 'hello' }));
  });
});
