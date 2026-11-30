const { expect, setAssertionEndpoint } = require('../../report/expect-report');

function expectHttp200(result, stepName) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), `${stepName}: HTTP status`).toBe(200);
}

function expectStoreLookup(result, expectedSellerId) {
  expectHttp200(result, 'get_stores');
  const data = result.body.data;
  expect(data.seller_id, 'get_stores: seller_id').toBe(expectedSellerId);
  expect(Array.isArray(data.company_stores), 'get_stores: company_stores should be an array')
    .toBe(true);
  expect(data.company_stores.length, 'get_stores: company_stores should not be empty')
    .toBeGreaterThan(0);
  expect(data.company_stores[0].store_id, 'get_stores: first store store_id')
    .toBeDefined();
  return data;
}

function expectProductsArray(data, stepName) {
  expect(data, `${stepName}: response data should exist`).toBeTruthy();
  expect(Object.hasOwn(data, 'products'), `${stepName}: data.products should exist`).toBe(true);
  expect(Array.isArray(data.products), `${stepName}: data.products should be an array`).toBe(true);
  expect(data.products.length, `${stepName}: data.products should not be empty`)
    .toBeGreaterThan(0);
}

function expectSyncedProductFields(product, expected, productId, stepName) {
  expect(product.product_id, `${stepName}: product_id`).toBe(productId);
  expect(product.price_base, `${stepName}: price_base`).toBe(expected.price_base);
  expect(product.price_sale, `${stepName}: price_sale`).toBe(expected.price_sale);
  expect(product.qty, `${stepName}: qty`).toBe(expected.qty);
  expect(product.status, `${stepName}: status`).toBe(expected.status);
  expect(product.slab_prices, `${stepName}: slab_prices`).toEqual(expected.slab_prices);
}

function expectCheckStockResponse(result, expected, sellerId, storeId, productId) {
  expectHttp200(result, 'check_stock');
  expectProductsArray(result.body.data, 'check_stock');
  const product = result.body.data.products[0];
  expect(product.seller_id, 'check_stock product 1: seller_id').toBe(sellerId);
  expect(product.store_id, 'check_stock product 1: store_id').toBe(storeId);
  expectSyncedProductFields(
    product,
    expected,
    productId,
    'check_stock product 1',
  );
}

function expectStoredProductResponse(result, expected, sellerId, storeId, productId) {
  expectHttp200(result, 'get_store_products after check_stock');
  expectProductsArray(result.body.data, 'get_store_products after check_stock');
  expect(result.body.data.seller_id, 'get_store_products after check_stock: seller_id')
    .toBe(sellerId);
  expect(result.body.data.store_id, 'get_store_products after check_stock: store_id')
    .toBe(storeId);
  expectSyncedProductFields(
    result.body.data.products[0],
    expected,
    productId,
    'get_store_products after check_stock product 1',
  );
}

module.exports = {
  expectHttp200,
  expectStoreLookup,
  expectCheckStockResponse,
  expectStoredProductResponse,
};
