const { expect, test } = require('@playwright/test');
const apiClient = require('../../commons/company/api-client');
const detailAssertions = require('../../commons/company/get-product-detail-assertions');
const inventoryAssertions = require('../../commons/company/inventory-assertions');
const storeAssertions = require('../../commons/company/store-assertions');
const commonAssertions = require('../../commons/company/assertions');
const testData = require('../../dataset/company/company-get-product-detail-data');

async function prepareProduct(request, data) {
  const storesResult = await apiClient.getStores(request, undefined, false, testData.SELLER_ID);
  const stores = storeAssertions.getStoresArray(storesResult, 'get_stores for get_product_detail');
  const store = stores.find((candidate) => candidate.store_code !== '');
  expect(store, 'get_stores: a store with a store_code is required').toBeTruthy();

  const sellerId = String(storesResult.body.data.seller_id);
  expect(Number.isSafeInteger(Number(sellerId)), 'get_stores: seller_id should be an integer')
    .toBe(true);
  const addResult = await apiClient.addProductsStore(
    request,
    store.store_id,
    [data.seedProduct],
    sellerId,
  );
  inventoryAssertions.expectHttpStatus(addResult, 200, 'add_products_store');

  if (data.productProperty) {
    const updateResult = await apiClient.updateProductProperty(
      request,
      [data.productProperty],
    );
    commonAssertions.expectPredataAccepted(updateResult, 'update_product_property');
  }

  const snapshotResult = await apiClient.getStoreProducts(
    request,
    store.store_id,
    data.seedProduct.product_id,
    sellerId,
  );
  const snapshot = inventoryAssertions.expectProductList(
    snapshotResult,
    data.seedProduct.product_id,
    'get_store_products before get_product_detail',
  );

  return { store, sellerId, snapshot };
}

async function runGetProductDetail(request, data, stepName) {
  const { store, sellerId, snapshot } = await prepareProduct(request, data);
  const result = await apiClient.getProductDetail(
    request,
    sellerId,
    store.store_id,
    data.seedProduct.product_id,
  );
  const item = detailAssertions.expectSuccess(result, stepName);

  expect(item.product_id, `${stepName}: product_id`).toBe(data.seedProduct.product_id);
  detailAssertions.expectProductCode(item, data.expectedCode, stepName);
  detailAssertions.expectProductMatchesSnapshot(item, snapshot, stepName);

  if (data.expectedProperties) {
    expect(item.product_properties, `${stepName}: product_properties`)
      .toEqual(data.expectedProperties);
  }

  const afterResult = await apiClient.getStoreProducts(
    request,
    store.store_id,
    data.seedProduct.product_id,
    sellerId,
  );
  const after = inventoryAssertions.expectProductList(
    afterResult,
    data.seedProduct.product_id,
    'get_store_products after get_product_detail',
  );
  inventoryAssertions.expectProductUnchanged(
    snapshot,
    after,
    `${stepName}: get_product_detail should not change stored product`,
  );
}

test.describe('CompanyStore get_product_detail', () => {
  test('TC_7.1: return a product code from the stored product', async ({ request }) => {
    await runGetProductDetail(request, testData.createTc71Data(), 'TC_7.1');
  });

  test('TC_7.2: return an empty product code when the product has no code', async ({ request }) => {
    await runGetProductDetail(request, testData.createTc72Data(), 'TC_7.2');
  });

  test('TC_7.3: return a populated product code', async ({ request }) => {
    await runGetProductDetail(request, testData.createTc73Data(), 'TC_7.3');
  });

  test('TC_08: return standard product fields with custom product properties', async ({ request }) => {
    await runGetProductDetail(request, testData.createTc08Data(), 'TC_08');
  });

  test('TC_09: return an empty object for empty product properties', async ({ request }) => {
    await runGetProductDetail(request, testData.createTc09Data(), 'TC_09');
  });

  test('TC_10: retain stored status when product property status is false', async ({ request }) => {
    await runGetProductDetail(request, testData.createTc10Data(), 'TC_10');
  });

  test('TC_11: retain stored status when product property status is true', async ({ request }) => {
    await runGetProductDetail(request, testData.createTc11Data(), 'TC_11');
  });
});
