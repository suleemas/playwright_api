const { expect, setAssertionEndpoint } = require('../../report/expect-report');

function expectHttpStatus(result, expectedStatus, stepName) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), `${stepName}: HTTP status`).toBe(expectedStatus);
}

function expectSuccessEnvelope(result, stepName, allowMissingMessage = false) {
  expectHttpStatus(result, 200, stepName);
  expect(result.body.code, `${stepName}: response code`).toBe(200);
  expect(result.body.status, `${stepName}: response status`).toBe('success');
  if (allowMissingMessage && result.body.message === undefined) return;
  expect(result.body.message, `${stepName}: response message`).toBe('');
}

function expectStoreList(result, requiredStatus) {
  expectSuccessEnvelope(result, 'get_stores');
  const stores = result.body.data?.company_stores;
  expect(Array.isArray(stores), 'get_stores: company_stores should be an array').toBe(true);
  expect(stores.length, 'get_stores: at least one store should be returned').toBeGreaterThan(0);

  const selectedStore = requiredStatus === undefined
    ? stores[0]
    : stores.find((store) => store.status === requiredStatus);
  expect(
    selectedStore,
    requiredStatus === undefined
      ? 'get_stores: first store should be available'
      : `get_stores: store with status ${requiredStatus} should be available`,
  ).toBeTruthy();

  return selectedStore;
}

function expectProductList(result, productId, stepName) {
  expectSuccessEnvelope(result, stepName);
  const products = result.body.data?.products;
  expect(Array.isArray(products), `${stepName}: products should be an array`).toBe(true);
  const product = products.find((item) => item.product_id === productId);
  expect(product, `${stepName}: product_id ${productId} should be returned`).toBeTruthy();
  return product;
}

function expectIncreaseSuccess(result, storeId, increments, snapshots, remainQtyFor) {
  expectSuccessEnvelope(result, 'increase_qty', true);
  const products = result.body.data?.products;
  expect(Array.isArray(products), 'increase_qty: products should be an array').toBe(true);
  expect(products, 'increase_qty: product count').toHaveLength(increments.length);

  increments.forEach((increment, index) => {
    const actual = products.find((item) => item.product_id === increment.product_id);
    expect(actual, `increase_qty: product_id ${increment.product_id}`).toBeTruthy();
    expect(actual.seller_id, `increase_qty: product ${index + 1} seller_id`).toBe(93);
    expect(actual.store_id, `increase_qty: product ${index + 1} store_id`).toBe(storeId);
    expect(actual.qty, `increase_qty: product ${index + 1} qty`).toBe(increment.qty);
    expect(
      actual.remain_qty,
      `increase_qty: product ${index + 1} remain_qty`,
    ).toBe(remainQtyFor(snapshots[index], increment));
  });

  return products;
}

function expectIncreaseError(result, storeId, error, expectedProducts) {
  expectHttpStatus(result, error.code, 'increase_qty');
  expect(result.body.code, 'increase_qty: response code').toBe(error.code);
  expect(result.body.status, 'increase_qty: response status').toBe('fail');
  const expectedMessage = typeof error.message === 'function'
    ? error.message(storeId)
    : error.message;
  expect(result.body.message, 'increase_qty: error message').toBe(expectedMessage);

  if (expectedProducts) {
    const products = result.body.data?.products;
    expect(Array.isArray(products), 'increase_qty: products should be an array').toBe(true);
    expect(products, 'increase_qty: product count').toHaveLength(expectedProducts.length);
    expectedProducts.forEach((expected, index) => {
      expect(products[index].seller_id, `increase_qty: product ${index + 1} seller_id`).toBe(93);
      expect(products[index].store_id, `increase_qty: product ${index + 1} store_id`).toBe(storeId);
      expect(products[index].product_id, `increase_qty: product ${index + 1} product_id`)
        .toBe(expected.product_id);
      expect(products[index].qty, `increase_qty: product ${index + 1} qty`).toBe(expected.qty);
      expect(products[index].remain_qty, `increase_qty: product ${index + 1} remain_qty`)
        .toBe(expected.remain_qty);
    });
  }
}

function expectProductUnchanged(before, after, stepName, mutableFields = []) {
  const mutable = new Set(mutableFields);
  Object.entries(before).forEach(([key, value]) => {
    if (mutable.has(key)) return;
    expect(after[key], `${stepName}: ${key} should not change`).toEqual(value);
  });
}

function expectStoredQuantity(after, before, increment, mode, stepName) {
  if (mode === 'qty_limit') {
    expect(after.qty, `${stepName}: qty should stay unchanged`).toBe(before.qty);
    expect(after.qty_limit, `${stepName}: qty_limit should increase by requested qty`)
      .toBe(before.qty_limit + increment.qty);
    return;
  }

  if (mode === 'unchanged') {
    expect(after.qty, `${stepName}: qty should remain unchanged`).toBe(before.qty);
    expect(after.qty_limit, `${stepName}: qty_limit should remain unchanged`).toBe(before.qty_limit);
    return;
  }

  if (before.price_flashsale > 0) {
    expect(after.qty, `${stepName}: flashsale qty should stay unchanged`).toBe(before.qty);
    expect(after.qty_limit, `${stepName}: flashsale qty_limit should increase`)
      .toBe(before.qty_limit + increment.qty);
  } else {
    expect(after.qty, `${stepName}: qty should increase`).toBe(before.qty + increment.qty);
    expect(after.qty_limit, `${stepName}: qty_limit should stay unchanged`).toBe(before.qty_limit);
  }
}

module.exports = {
  expectHttpStatus,
  expectStoreList,
  expectProductList,
  expectIncreaseSuccess,
  expectIncreaseError,
  expectProductUnchanged,
  expectStoredQuantity,
};
