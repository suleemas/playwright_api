const { test } = require('@playwright/test');
const apiClient = require('../../commons/company/api-client');
const assertions = require('../../commons/company/check-stock-assertions');
const testData = require('../../dataset/company/company-check-stock-data');

async function runCheckStockFlow(request) {
  const storesResult = await apiClient.getStoresWithFilters(
    request,
    testData.getStoresBody,
    String(testData.sellerId),
    { 'a-tid': apiClient.createPostmanATid() },
    'amaze',
  );
  const storeData = assertions.expectStoreLookup(storesResult, testData.sellerId);
  const storeId = storeData.company_stores[0].store_id;
  const productId = testData.seedProducts[0].product_id;

  const addProductsResult = await apiClient.addProductsStore(
    request,
    storeId,
    testData.seedProducts,
    String(testData.sellerId),
    { 'a-tid': apiClient.createPostmanATid() },
    'amaze',
  );
  assertions.expectHttp200(addProductsResult, 'add_products_store');

  const getStoreProductsOptions = {
    aTid: apiClient.createPostmanATid(),
    includePagination: false,
    source: 'CompanystoreGateway',
    host: 'amaze',
  };
  const beforeResult = await apiClient.getStoreProducts(
    request,
    storeId,
    productId,
    String(testData.sellerId),
    getStoreProductsOptions,
  );
  assertions.expectHttp200(beforeResult, 'get_store_products before check_stock');

  const checkStockResult = await apiClient.checkStock(
    request,
    [{
      product_id: productId,
      store_id: storeId,
      seller_id: storeData.seller_id,
    }],
    undefined,
    0,
    'amaze',
  );
  assertions.expectCheckStockResponse(
    checkStockResult,
    testData.expectedSyncedProduct,
    storeData.seller_id,
    storeId,
    productId,
  );

  const afterResult = await apiClient.getStoreProducts(
    request,
    storeId,
    productId,
    String(testData.sellerId),
    { ...getStoreProductsOptions, aTid: apiClient.createPostmanATid() },
  );
  assertions.expectStoredProductResponse(
    afterResult,
    testData.expectedSyncedProduct,
    storeData.seller_id,
    storeId,
    productId,
  );
}

test.describe('CompanyStore check_stock - Seller_id = 4', () => {
  test('TC_01 : Verify v2/check_stock api sync= 0 can sync Makro correctly.', async ({ request }) => {
    await runCheckStockFlow(request);
  });
});
