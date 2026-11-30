const { expect, setAssertionEndpoint } = require('../../report/expect-report');

const DATA_FIELDS = [
  'seller_id',
  'company_stores',
  'available_delivery_types',
  'offset',
  'limit',
  'total_store',
];

function expectSuccess(result, stepName, options = {}) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), `${stepName}: HTTP status`).toBe(200);
  expect(result.body.code, `${stepName}: response code`).toBe(200);
  expect(result.body.status, `${stepName}: response status`).toBe('success');
  expect(['', null], `${stepName}: response message`).toContain(result.body.message);

  const data = result.body.data;
  expect(data, `${stepName}: data should be an object`).toBeTruthy();
  for (const field of options.dataFields || DATA_FIELDS) {
    expect(Object.hasOwn(data, field), `${stepName}: data.${field} should exist`).toBe(true);
  }
  if (Object.hasOwn(data, 'company_stores')) {
    expect(Array.isArray(data.company_stores), `${stepName}: company_stores should be an array`)
      .toBe(true);
  }
  if (options.nonEmpty) {
    expect(Array.isArray(data.company_stores), `${stepName}: company_stores should be an array`)
      .toBe(true);
    expect(data.company_stores.length, `${stepName}: company_stores should not be empty`)
      .toBeGreaterThan(0);
  }
  return data;
}

function expectSellerError(result, expectedMessage) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), 'get_stores invalid seller: HTTP status').toBe(400);
  expect(result.body.code, 'get_stores invalid seller: response code').toBe(400);
  expect(result.body.status, 'get_stores invalid seller: response status').toBe('fail');
  expect(result.body.message, 'get_stores invalid seller: response message')
    .toContain(expectedMessage);
}

function expectTotalStoreMatchesPage(data, stepName) {
  expect(data.company_stores, `${stepName}: company_stores count`)
    .toHaveLength(data.total_store);
}

function getNestedStoreIds(value, ids = []) {
  if (Array.isArray(value)) {
    value.forEach((item) => getNestedStoreIds(item, ids));
  } else if (value && typeof value === 'object') {
    for (const [key, nestedValue] of Object.entries(value)) {
      if ((key === 'store_id' || key === 'id') && nestedValue !== undefined && nestedValue !== null) {
        ids.push(String(nestedValue));
      }
      getNestedStoreIds(nestedValue, ids);
    }
  }
  return ids;
}

function expectNestedStoreIds(data, expectedIds, stepName) {
  const ids = getNestedStoreIds(data);
  expect(ids.length, `${stepName}: at least one store ID should be returned`).toBeGreaterThan(0);
  for (const id of expectedIds) {
    expect(ids, `${stepName}: store ID ${id} should be returned`).toContain(String(id));
  }
}

function expectDeliveryTypes(data, stepName) {
  expect(data.company_stores.length, `${stepName}: stores should be returned`).toBeGreaterThan(0);
  let storesWithDelivery = 0;
  for (const [index, store] of data.company_stores.entries()) {
    expect(Array.isArray(store.delivery_types), `${stepName}: store[${index}] delivery_types`)
      .toBe(true);
    if (store.delivery_types.length === 0) continue;

    storesWithDelivery += 1;
    for (const [deliveryIndex, delivery] of store.delivery_types.entries()) {
      expect(delivery, `${stepName}: store[${index}] delivery[${deliveryIndex}]`)
        .toHaveProperty('name');
      expect(delivery, `${stepName}: store[${index}] delivery[${deliveryIndex}]`)
        .toHaveProperty('status');
    }
  }
  expect(storesWithDelivery, `${stepName}: at least one store should have delivery types`)
    .toBeGreaterThan(0);
}

function expectStoreCodes(data, stepName) {
  expect(data.company_stores.length, `${stepName}: stores should be returned`).toBeGreaterThan(0);
  for (const [index, store] of data.company_stores.entries()) {
    expect(typeof store.store_code, `${stepName}: store[${index}] store_code type`).toBe('string');
    expect(store.store_code.length, `${stepName}: store[${index}] store_code`)
      .toBeGreaterThan(0);
  }
}

module.exports = {
  expectSuccess,
  expectSellerError,
  expectTotalStoreMatchesPage,
  expectNestedStoreIds,
  expectDeliveryTypes,
  expectStoreCodes,
};
