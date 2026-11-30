const { test } = require('@playwright/test');
const apiClient = require('../../commons/company/api-client');
const assertions = require('../../commons/company/check-stock-lotus-assertions');
const testData = require('../../dataset/company/company-check-stock-lotus-data');

const hosts = ['lotus', 'amaze'];

async function registerStoreOnBothHosts(request, store, sellerId) {
  for (const host of hosts) {
    await apiClient.registerStore(request, store, String(sellerId), {}, host);
  }
}

async function getStore(request, scenario, host) {
  const result = await apiClient.getStoresWithFilters(
    request,
    scenario.storeLookup,
    scenario.storeLookupSellerHeader,
    { 'a-tid': apiClient.createPostmanATid() },
    host,
  );
  const data = assertions.expectStoresLookup(
    result,
    scenario.expectedLookupSellerId,
    'get_stores',
  );
  return {
    sellerId: data.seller_id,
    storeId: data.company_stores[0].store_id,
  };
}

async function runSeller2Case(request, scenario, host) {
  await registerStoreOnBothHosts(
    request,
    testData.registerStores.seller2,
    testData.seller2.sellerId,
  );
  const { sellerId, storeId } = await getStore(request, scenario, host);
  const addResult = await apiClient.addProductsStore(
    request,
    storeId,
    scenario.seedProducts || testData.seller2.products,
    String(sellerId),
    { 'a-tid': apiClient.createPostmanATid() },
    host,
  );
  assertions.expectHttp200(addResult, 'add_products_store');

  for (const productId of scenario.preSyncProductIds) {
    const stepName = `get_store_products before check_stock ${productId}`;
    const result = await apiClient.getStoreProducts(
      request,
      storeId,
      productId,
      String(sellerId),
      {
        aTid: apiClient.createPostmanATid(),
        includePagination: false,
        source: 'CompanystoreGateway',
        host,
      },
    );
    await assertions.attachApiResponse(result, stepName);
    assertions.expectHttp200(result, stepName);
  }

  const checkStockProducts = scenario.checkStockProducts.map(({ product_id, child_products }) => ({
    product_id,
    store_id: storeId,
    seller_id: sellerId,
    ...(child_products ? { child_products } : {}),
  }));
  const checkATid = `${apiClient.createPostmanATid()}${scenario.checkStockATidSuffix || ''}`;

  if (scenario.asyncMode === 1) {
    const cacheResult = await apiClient.checkStock(
      request,
      checkStockProducts,
      apiClient.createPostmanATid(),
      scenario.asyncMode,
      host,
    );
    await assertions.attachApiResponse(cacheResult, 'check_stock - cache');
    assertions.expectHttp200(cacheResult, 'check_stock - cache');
  }

  const checkResult = await apiClient.checkStock(
    request,
    checkStockProducts,
    checkATid,
    scenario.asyncMode,
    host,
  );
  await assertions.attachApiResponse(checkResult, 'check_stock');
  assertions.expectSeller2CheckStock(checkResult, scenario, sellerId, storeId);

  for (const expected of scenario.postSyncProducts) {
    const stepName = `get_store_products after check_stock ${expected.productId}`;
    const result = await apiClient.getStoreProducts(
      request,
      storeId,
      expected.productId,
      String(sellerId),
      {
        aTid: apiClient.createPostmanATid(),
        includePagination: false,
        source: 'CompanystoreGateway',
        host,
      },
    );
    await assertions.attachApiResponse(result, stepName);
    assertions.expectStoredProduct(
      result,
      expected,
      sellerId,
      storeId,
      stepName,
    );
  }
}

test.describe('CompanyStore check_stock - Seller_id = 2 (Lotus and Amaze)', () => {
  for (const scenario of testData.seller2.cases) {
    for (const host of hosts) {
      test(`[${host}] ${scenario.title}`, async ({ request }) => {
        await runSeller2Case(request, scenario, host);
      });
    }
  }
});
