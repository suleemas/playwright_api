const { expect, setAssertionEndpoint } = require('../../report/expect-report');

const EXPECTED_STORE_KEYS = [
  'store_id',
  'seller_id',
  'company_id',
  'store_code',
  'name_th',
  'name_en',
  'delivery_types',
  'trade_country',
  'trade_timezone',
  'lat',
  'lon',
  'address',
  'trade_code',
  'trade_name',
  'trade_zipcode',
  'trade_district',
  'trade_subdistrict',
  'status',
  'first_open_at',
  'created_at',
  'updated_at',
  'supportPhoneNumber',
  'state',
  'storeEmail',
  'delivery_hours',
  'street',
  'name_rider_app',
  'openings',
  'cdb1',
  'cdb2',
  'cdb3',
  'distance',
].sort();

function expectSuccessEnvelope(result, stepName) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), `${stepName}: HTTP status`).toBe(200);
  expect(result.body.code, `${stepName}: response code`).toBe(200);
  expect(result.body.status, `${stepName}: response status`).toBe('success');
  expect(result.body.message, `${stepName}: response message`).toBe('');
}

function expectRegistrationSuccess(result, storeId) {
  expectSuccessEnvelope(result, `register_store ${storeId}`);
}

function expectMergeResult(result, stepName, options = {}) {
  expectSuccessEnvelope(result, stepName);
  const data = result.body.data;
  expect(data, `${stepName}: data should be an object`).toBeTruthy();

  if (options.expectedTotal !== undefined) {
    expect(data.total_store_processed, `${stepName}: total_store_processed`)
      .toBe(options.expectedTotal);
  } else {
    expect(typeof data.total_store_processed, `${stepName}: total_store_processed type`)
      .toBe('number');
  }

  if (options.expectedSuccess !== undefined) {
    expect(data.successful_update, `${stepName}: successful_update`)
      .toBe(options.expectedSuccess);
  } else {
    expect(typeof data.successful_update, `${stepName}: successful_update type`)
      .toBe('number');
  }

  expect(Array.isArray(data.fail_store_ids), `${stepName}: fail_store_ids should be an array`)
    .toBe(true);

  if (options.expectedFailedIds) {
    expect(data.fail_store_ids, `${stepName}: failed store IDs`)
      .toEqual(options.expectedFailedIds);
  }
  if (options.expectedFailedCount !== undefined) {
    expect(data.fail_store_ids, `${stepName}: failed store count`)
      .toHaveLength(options.expectedFailedCount);
    data.fail_store_ids.forEach((storeId) => {
      expect(typeof storeId, `${stepName}: failed store ID type`).toBe('number');
    });
  }
}

function getStoresArray(result, stepName) {
  expectSuccessEnvelope(result, stepName);
  const stores = result.body.data?.company_stores;
  expect(Array.isArray(stores), `${stepName}: company_stores should be an array`).toBe(true);
  return stores;
}

function expectStoreMatches(result, storeId, expectedFields, stepName, options = {}) {
  const stores = getStoresArray(result, stepName);
  const actual = stores.find((store) => store.store_id === storeId);
  expect(actual, `${stepName}: store_id ${storeId} should be returned`).toBeTruthy();

  Object.entries(expectedFields).forEach(([key, value]) => {
    expect(actual[key], `${stepName}: ${key}`).toEqual(value);
  });

  (options.forbiddenFields || []).forEach((field) => {
    if (field.startsWith('delivery_types[')) {
      const [, index, key] = field.match(/^delivery_types\[(\d+)\]\.(.+)$/) || [];
      expect(
        actual.delivery_types?.[Number(index)]?.[key],
        `${stepName}: forbidden field ${field}`,
      ).toBeUndefined();
    } else {
      expect(actual[field], `${stepName}: forbidden field ${field}`).toBeUndefined();
    }
  });

  if (options.exactKeys) {
    expect(Object.keys(actual).sort(), `${stepName}: exact store response keys`)
      .toEqual(EXPECTED_STORE_KEYS);
  }
}

function expectStoreMissing(result, storeId, stepName, requireEmpty = false) {
  const stores = getStoresArray(result, stepName);
  expect(
    stores.find((store) => store.store_id === storeId),
    `${stepName}: store_id ${storeId} should not be returned`,
  ).toBeUndefined();
  if (requireEmpty) {
    expect(stores, `${stepName}: company_stores should be empty`).toEqual([]);
  }
}

module.exports = {
  expectRegistrationSuccess,
  expectMergeResult,
  getStoresArray,
  expectStoreMatches,
  expectStoreMissing,
};
