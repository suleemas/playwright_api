const { test } = require('@playwright/test');
const {
  expect,
  setAssertionEndpoint,
  valueForReport,
} = require('../../report/expect-report');

function expectHttp200(result, stepName) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), `${stepName}: HTTP status`).toBe(200);
}

async function attachApiResponse(result, stepName, requestBody = result.requestBody) {
  const response = result.response;
  const responseLog = {
    step: stepName,
    endpoint: response.url(),
    method: 'POST',
    httpStatus: response.status(),
    ...(requestBody === undefined ? {} : { requestBody: valueForReport(requestBody) }),
    responseBody: valueForReport(result.body),
  };

  await test.info().attach(`API Response - ${stepName}`, {
    body: Buffer.from(JSON.stringify(responseLog, null, 2)),
    contentType: 'application/json',
  });
}

function expectStoresLookup(result, expectedSellerId, stepName) {
  expectHttp200(result, stepName);
  const data = result.body.data;
  expect(data.seller_id, `${stepName}: seller_id`).toBe(expectedSellerId);
  expect(Array.isArray(data.company_stores), `${stepName}: company_stores should be an array`)
    .toBe(true);
  expect(data.company_stores.length, `${stepName}: company_stores should not be empty`)
    .toBeGreaterThan(0);
  expect(data.company_stores[0].store_id, `${stepName}: first store_id`)
    .toBeDefined();
  return data;
}

function expectProductsArray(data, stepName) {
  expect(data, `${stepName}: response data should exist`).toBeTruthy();
  expect(Array.isArray(data.products), `${stepName}: products should be an array`).toBe(true);
  expect(data.products.length, `${stepName}: products should not be empty`).toBeGreaterThan(0);
}

function expectSeller2CheckStock(result, scenario, sellerId, storeId) {
  expectHttp200(result, 'check_stock');
  const data = result.body.data;
  expectProductsArray(data, 'check_stock');

  for (const [index, expected] of scenario.checkStockExpected.products.entries()) {
    const stepName = `check_stock product ${index + 1}`;
    const product = data.products[index];
    expect(product.seller_id, `${stepName}: seller_id`).toBe(sellerId);
    expect(product.store_id, `${stepName}: store_id`).toBe(storeId);
    expect(product.product_id, `${stepName}: product_id`).toBe(expected.productId);
    expect(product.qty, `${stepName}: qty`).toBe(expected.qty);
    if (expected.isCheckStock !== undefined) {
      expect(product, `${stepName}: is_check_stock should exist`)
        .toHaveProperty('is_check_stock');
      expect(product.is_check_stock, `${stepName}: is_check_stock`)
        .toBe(expected.isCheckStock);
    }
    if (expected.status !== undefined) {
      expect(product.status, `${stepName}: status`).toBe(expected.status);
    }
    if (expected.productCode !== undefined) {
      expect(product.product_code, `${stepName}: product_code`).toBe(expected.productCode);
    }
    if (expected.noChildProducts) {
      expect(product.child_products ?? [], `${stepName}: child_products should be empty`)
        .toEqual([]);
    }

    if (expected.children) {
      for (const [childIndex, expectedChild] of expected.children.entries()) {
        const child = product.child_products[childIndex];
        expect(child.product_id, `${stepName} child ${childIndex + 1}: product_id`)
          .toBe(expectedChild.productId);
        expect(child.qty, `${stepName} child ${childIndex + 1}: qty`)
          .toBe(expectedChild.qty);
      }
    }
  }
}

function expectSeller3CheckStock(result, scenario, sellerId, storeIds) {
  expectHttp200(result, 'check_stock');
  const data = result.body.data;
  expectProductsArray(data, 'check_stock');

  for (const [index, expected] of scenario.checkStockExpected.products.entries()) {
    const stepName = `check_stock product ${index + 1}`;
    const product = data.products[index];
    const storeId = storeIds[expected.storeNumber];
    expect(product.seller_id, `${stepName}: seller_id`).toBe(sellerId);
    expect(product.store_id, `${stepName}: store_id`).toBe(storeId);
    expect(product.product_id, `${stepName}: product_id`).toBe(expected.productId);
    expect(product.qty, `${stepName}: qty`).toBe(expected.qty);

    for (const [childIndex, expectedChild] of expected.children.entries()) {
      const child = product.child_products[childIndex];
      expect(child.product_id, `${stepName} child ${childIndex + 1}: product_id`)
        .toBe(expectedChild.productId);
      expect(child.qty, `${stepName} child ${childIndex + 1}: qty`)
        .toBe(expectedChild.qty);
    }
  }
}

function expectStoredProduct(result, expected, sellerId, storeId, stepName) {
  expectHttp200(result, stepName);
  const data = result.body.data;
  expectProductsArray(data, stepName);
  expect(data.seller_id, `${stepName}: seller_id`).toBe(sellerId);
  expect(data.store_id, `${stepName}: store_id`).toBe(storeId);
  expect(data.products[0].product_id, `${stepName}: product_id`).toBe(expected.productId);
  expect(data.products[0].qty, `${stepName}: qty`).toBe(expected.qty);
  if (expected.productCode !== undefined) {
    expect(data.products[0].product_code, `${stepName}: product_code`)
      .toBe(expected.productCode);
  }
}

module.exports = {
  expectHttp200,
  attachApiResponse,
  expectStoresLookup,
  expectSeller2CheckStock,
  expectSeller3CheckStock,
  expectStoredProduct,
};
