const { expect, setAssertionEndpoint } = require('../../report/expect-report');
const storeAssertions = require('./store-assertions');

const REQUIRED_STORE_FIELDS = [
  'store_id',
  'seller_id',
  'store_code',
  'name_th',
  'name_en',
  'trade_country',
  'trade_timezone',
  'state',
  'trade_code',
  'trade_name',
  'street',
  'delivery_hours',
  'supportPhoneNumber',
  'storeEmail',
  'name_rider_app',
  'lat',
  'lon',
  'address',
  'trade_zipcode',
  'trade_district',
  'trade_subdistrict',
  'status',
  'delivery_types',
  'openings',
];

const REQUIRED_DELIVERY_FIELDS = [
  'id',
  'name',
  'trade_radius',
  'trade_postcode',
  'trade_subdistrict',
  'trade_area',
  'payment_types',
  'status',
  'is_polygon',
];

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function expectBatchSuccess(result, expectedStoreIds) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), 'register_store_batch: HTTP status').toBe(200);
  expect(result.body.code, 'register_store_batch: response code').toBe(200);
  expect(result.body.status, 'register_store_batch: response status').toBe('success');
  expect(['', undefined], 'register_store_batch: response message')
    .toContain(result.body.message);
  expect(result.body.data.total_store_processed, 'register_store_batch: total_store_processed')
    .toBe(expectedStoreIds.length);
  expect(result.body.data.processed_store_ids, 'register_store_batch: processed_store_ids')
    .toEqual(expectedStoreIds);
  expect(result.body.data.fail_store_ids, 'register_store_batch: fail_store_ids').toEqual([]);
}

function expectBatchConflict(result, expectedMessage) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), 'register_store_batch: HTTP status').toBe(409);
  expect(result.body.code, 'register_store_batch: response code').toBe(409);
  expect(result.body.status, 'register_store_batch: response status').toBe('fail');
  expect(result.body.message, 'register_store_batch: response message').toBe(expectedMessage);
}

function expectBatchStoreMatches(result, expected, stepName, options = {}) {
  storeAssertions.expectStoreMatches(
    result,
    expected.store_id,
    expected,
    stepName,
    { forbiddenFields: options.hiddenFields },
  );
  const actual = result.body.data.company_stores.find(
    (store) => store.store_id === expected.store_id,
  );

  REQUIRED_STORE_FIELDS.forEach((field) => {
    if (expected[field] === undefined) return;
    expect(actual, `${stepName}: required field ${field}`).toHaveProperty(field);
  });

  expect(Array.isArray(actual.delivery_types), `${stepName}: delivery_types`).toBe(true);
  expect(actual.delivery_types, `${stepName}: delivery type count`).toHaveLength(3);
  actual.delivery_types.forEach((deliveryType, index) => {
    REQUIRED_DELIVERY_FIELDS.forEach((field) => {
      expect(
        deliveryType,
        `${stepName}: delivery_types[${index}] required field ${field}`,
      ).toHaveProperty(field);
    });
  });
  options.expectedDeliveryTypes.forEach((deliveryType, index) => {
    expect(actual.delivery_types[index].id, `${stepName}: delivery_types[${index}].id`)
      .toBe(deliveryType.id);
    expect(actual.delivery_types[index].name, `${stepName}: delivery_types[${index}].name`)
      .toBe(deliveryType.name);
    if (deliveryType.trade_radius !== undefined) {
      expect(actual.delivery_types[index].trade_radius, `${stepName}: delivery_types[${index}].trade_radius`)
        .toBe(deliveryType.trade_radius);
    }
    if (deliveryType.payment_types !== undefined) {
      expect(actual.delivery_types[index].payment_types, `${stepName}: delivery_types[${index}].payment_types`)
        .toEqual(deliveryType.payment_types);
    }
  });

  DAYS.forEach((day) => {
    expect(actual.openings, `${stepName}: openings.${day}`).toHaveProperty(day);
    expect(Array.isArray(actual.openings[day]), `${stepName}: openings.${day} should be an array`)
      .toBe(true);
    actual.openings[day].forEach((hours, index) => {
      expect(hours, `${stepName}: openings.${day}[${index}].from`).toHaveProperty('from');
      expect(hours, `${stepName}: openings.${day}[${index}].to`).toHaveProperty('to');
      expect(hours.from, `${stepName}: openings.${day}[${index}].from`).toBe('07:00:00');
      expect(hours.to, `${stepName}: openings.${day}[${index}].to`).toBe('20:00:00');
    });
  });

  (options.hiddenValues || []).forEach((value) => {
    expect(JSON.stringify(result.body), `${stepName}: hidden value ${value}`)
      .not.toContain(value);
  });

  return actual;
}

module.exports = {
  expectBatchSuccess,
  expectBatchConflict,
  expectBatchStoreMatches,
};
