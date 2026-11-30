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

async function getStores(
  request,
  body,
  sellerHeader,
  expectedSellerId,
  stepName,
  host,
) {
  const result = await apiClient.getStoresWithFilters(
    request,
    body,
    sellerHeader,
    { 'a-tid': apiClient.createPostmanATid() },
    host,
  );
  const data = assertions.expectStoresLookup(result, expectedSellerId, stepName);
  return data;
}

async function addProducts(request, storeId, products, sellerId, stepName, host) {
  const result = await apiClient.addProductsStore(
    request,
    storeId,
    products,
    String(sellerId),
    { 'a-tid': apiClient.createPostmanATid() },
    host,
  );
  assertions.expectHttp200(result, stepName);
}

async function getProduct(
  request,
  productId,
  storeId,
  sellerId,
  stepName,
  host,
  logResponse = false,
) {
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
  if (logResponse) {
    await assertions.attachApiResponse(result, stepName);
  }
  assertions.expectHttp200(result, stepName);
  return result;
}

async function runSeller3Case(request, scenario, host) {
  await registerStoreOnBothHosts(
    request,
    testData.registerStores.seller3.store11,
    testData.seller3.sellerId,
  );
  const firstStoreData = await getStores(
    request,
    scenario.firstStoreLookup,
    scenario.firstLookupSellerHeader,
    scenario.expectedFirstLookupSellerId,
    'get_stores store 1',
    host,
  );
  const sellerId = firstStoreData.seller_id;
  const storeIds = {
    1: firstStoreData.company_stores[0].store_id,
  };

  await addProducts(
    request,
    storeIds[1],
    testData.productsByStore[1],
    sellerId,
    'add_products_store store 1',
    host,
  );
  for (const product of scenario.preSyncProducts.filter((item) => item.storeNumber === 1)) {
    await getProduct(
      request,
      product.productId,
      storeIds[1],
      sellerId,
      `get_store_products before check_stock ${product.productId}`,
      host,
      true,
    );
  }

  await registerStoreOnBothHosts(
    request,
    testData.registerStores.seller3.store639,
    sellerId,
  );
  const secondStoreData = await getStores(
    request,
    scenario.secondStoreLookup,
    scenario.secondLookupSellerHeader === 'responseSellerId'
      ? String(sellerId)
      : scenario.secondLookupSellerHeader,
    scenario.expectedSecondLookupSellerId,
    'get_stores store 2',
    host,
  );
  storeIds[2] = secondStoreData.company_stores[0].store_id;
  await addProducts(
    request,
    storeIds[2],
    testData.productsByStore[2],
    sellerId,
    'add_products_store store 2',
    host,
  );
  for (const product of scenario.preSyncProducts.filter((item) => item.storeNumber === 2)) {
    await getProduct(
      request,
      product.productId,
      storeIds[2],
      sellerId,
      `get_store_products before check_stock ${product.productId}`,
      host,
      true,
    );
  }

  const checkStockProducts = scenario.checkStockProducts.map((product) => ({
    product_id: product.product_id,
    store_id: storeIds[product.storeNumber],
    seller_id: sellerId,
    child_products: product.child_products,
  }));
  if (scenario.asyncMode === 1) {
    const cacheResult = await apiClient.checkStock(
      request,
      checkStockProducts,
      apiClient.createPostmanATid(),
      scenario.asyncMode,
      host,
    );
    assertions.expectHttp200(cacheResult, 'check_stock - cache');
  }

  const checkResult = await apiClient.checkStock(
    request,
    checkStockProducts,
    apiClient.createPostmanATid(),
    scenario.asyncMode,
    host,
  );
  assertions.expectSeller3CheckStock(checkResult, scenario, sellerId, storeIds);

  for (const expected of scenario.postSyncProducts) {
    const result = await getProduct(
      request,
      expected.productId,
      storeIds[expected.storeNumber],
      sellerId,
      `get_store_products after check_stock ${expected.productId}`,
      host,
      true,
    );
    assertions.expectStoredProduct(
      result,
      expected,
      sellerId,
      storeIds[expected.storeNumber],
      `get_store_products after check_stock ${expected.productId}`,
    );
  }
}

test.describe('CompanyStore check_stock - Seller_id = 3 (Lotus and Amaze)', () => {
  for (const scenario of testData.seller3.cases) {
    for (const host of hosts) {
      test(`[${host}] ${scenario.title}`, async ({ request }) => {
        await runSeller3Case(request, scenario, host);
      });
    }
  }
});
