const { expect, setAssertionEndpoint } = require('../../report/expect-report');

function expectHttpStatus(result, expectedStatus, stepName) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), `${stepName}: HTTP status`).toBe(expectedStatus);
}

function expectSuccessEnvelope(result, stepName, allowedMessages = ['']) {
  expectHttpStatus(result, 200, stepName);
  expect(result.body.code, `${stepName}: response code`).toBe(200);
  expect(result.body.status, `${stepName}: response status`).toBe('success');
  expect(allowedMessages, `${stepName}: response message`).toContain(result.body.message);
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

function expectDecreaseSuccess(result, storeId, decreases, snapshots, remainQtyFor) {
  expectSuccessEnvelope(result, 'decrease_qty', ['', undefined]);
  const products = result.body.data?.products;
  expect(Array.isArray(products), 'decrease_qty: products should be an array').toBe(true);
  expect(products, 'decrease_qty: product count').toHaveLength(decreases.length);

  decreases.forEach((decrease, index) => {
    const actual = products.find((item) => item.product_id === decrease.product_id);
    expect(actual, `decrease_qty: product_id ${decrease.product_id}`).toBeTruthy();
    expect(actual.seller_id, `decrease_qty: product ${index + 1} seller_id`).toBe(93);
    expect(actual.store_id, `decrease_qty: product ${index + 1} store_id`).toBe(storeId);
    expect(actual.qty, `decrease_qty: product ${index + 1} qty`).toBe(decrease.qty);
    expect(
      actual.remain_qty,
      `decrease_qty: product ${index + 1} remain_qty`,
    ).toBe(remainQtyFor(snapshots[index], decrease));
  });
}

function expectDecreaseError(result, storeId, error, expectedProducts) {
  expectHttpStatus(result, error.code, 'decrease_qty');
  expect(result.body.code, 'decrease_qty: response code').toBe(error.code);
  expect(result.body.status, 'decrease_qty: response status').toBe('fail');
  if (error.messageIncludes) {
    expect(result.body.message, 'decrease_qty: error message')
      .toContain(error.messageIncludes);
  } else {
    const expectedMessage = typeof error.message === 'function'
      ? error.message(storeId)
      : error.message;
    expect(result.body.message, 'decrease_qty: error message').toBe(expectedMessage);
  }

  if (expectedProducts) {
    const products = result.body.data?.products;
    expect(Array.isArray(products), 'decrease_qty: products should be an array').toBe(true);
    expect(products, 'decrease_qty: product count').toHaveLength(expectedProducts.length);
    expectedProducts.forEach((expected, index) => {
      expect(products[index].seller_id, `decrease_qty: product ${index + 1} seller_id`).toBe(93);
      expect(products[index].store_id, `decrease_qty: product ${index + 1} store_id`).toBe(storeId);
      expect(products[index].product_id, `decrease_qty: product ${index + 1} product_id`)
        .toBe(expected.product_id);
      expect(products[index].qty, `decrease_qty: product ${index + 1} qty`).toBe(expected.qty);
      expect(
        products[index].remain_qty,
        `decrease_qty: product ${index + 1} remain_qty`,
      ).toBe(expected.remain_qty);
    });
  }
}

function expectProductUnchanged(before, after, stepName) {
  Object.entries(before).forEach(([key, value]) => {
    expect(after[key], `${stepName}: ${key} should not change`).toEqual(value);
  });
}

function expectStoredDecrease(after, before, decrease, stepName) {
  if (before.price_flashsale > 0) {
    expect(after.qty, `${stepName}: flashsale qty should stay unchanged`).toBe(before.qty);
    expect(after.qty_limit, `${stepName}: flashsale qty_limit should decrease`)
      .toBe(before.qty_limit - decrease.qty);
    return;
  }

  expect(after.qty, `${stepName}: qty should decrease`)
    .toBe(before.qty - decrease.qty);
  expect(after.qty_limit, `${stepName}: qty_limit should stay unchanged`).toBe(before.qty_limit);
}

module.exports = {
  expectHttpStatus,
  expectStoreList,
  expectProductList,
  expectDecreaseSuccess,
  expectDecreaseError,
  expectProductUnchanged,
  expectStoredDecrease,
};
