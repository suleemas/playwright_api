const { test } = require('@playwright/test');
const apiClient = require('../../commons/company/api-client');
const assertions = require('../../commons/company/check-stock-seller-5-assertions');
const testData = require('../../dataset/company/company-check-stock-seller-5-data');

function resolveTemplate(value, productCodes) {
  if (typeof value === 'string') {
    return value.replace(/\{\{product_code(\d+)}}/g, (template, codeIndex) => {
      const code = productCodes[Number(codeIndex) - 1];
      if (typeof code !== 'string' || code.length === 0) {
        throw new Error(`1688 refresh did not provide a value for ${template}`);
      }
      return code;
    });
  }
  if (Array.isArray(value)) return value.map((item) => resolveTemplate(item, productCodes));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, resolveTemplate(item, productCodes)]),
    );
  }
  return value;
}

function resolveStoreId(storeReference, selectedStoreId, selectedStore2Id) {
  if (storeReference === 'selected') return selectedStoreId;
  if (storeReference === 'selected2') return selectedStore2Id;
  return storeReference;
}

function toCheckStockProducts(products, selectedStoreId, selectedStore2Id) {
  return products.map(({ storeId, ...product }) => ({
    ...product,
    store_id: resolveStoreId(storeId, selectedStoreId, selectedStore2Id),
  }));
}

async function addProducts(request, products, storeId, sellerId) {
  const result = await apiClient.addProductsStore(
    request,
    storeId,
    products,
    String(sellerId),
    {},
    'amaze',
  );
  assertions.expectHttp200(result, 'add_products_store');
}

async function captureSnapshots(
  request,
  scenario,
  selectedStoreId,
  selectedStore2Id,
  sellerId,
  productCodes,
  options = {},
) {
  const snapshots = new Map();
  const snapshotRequests = [];
  let secondaryStoreAdded = false;

  for (let index = 0; index <= scenario.snapshots.length; index += 1) {
    if (
      options.beforeCheckStock
      && scenario.secondaryStoreProducts
      && !secondaryStoreAdded
      && index === scenario.secondaryStoreAfterSnapshots
    ) {
      await addProducts(
        request,
        resolveTemplate(scenario.secondaryStoreProducts, productCodes),
        selectedStore2Id,
        sellerId,
      );
      secondaryStoreAdded = true;
    }

    if (index === scenario.snapshots.length) break;
    const snapshotRequest = scenario.snapshots[index];
    const storeId = resolveStoreId(snapshotRequest.storeId, selectedStoreId, selectedStore2Id);
    const result = await apiClient.getStoreProducts(
      request,
      storeId,
      snapshotRequest.productId,
      String(sellerId),
      {
        aTid: apiClient.createPostmanATid(),
        includePagination: false,
        source: snapshotRequest.source,
        host: 'amaze',
      },
    );
    const product = assertions.expectSnapshotResponse(
      result,
      `get_store_products${index + 1}`,
    );
    const snapshotKey = snapshotRequest.snapshotKey ?? index + 1;
    snapshots.set(snapshotKey, product);
    snapshotRequests.push({ ...snapshotRequest, product, storeId, snapshotKey });
  }

  return { snapshots, snapshotRequests };
}

async function runSeller5Scenario(request, scenario) {
  const refreshResult = await apiClient.refresh1688Inventory(
    request,
    testData.externalProductCodes,
  );
  const requiresProductCodes = scenario.seedProducts.some((product) => (
    /\{\{product_code\d+}}/.test(product.product_code)
  )) || (scenario.secondaryStoreProducts || []).some((product) => (
    /\{\{product_code\d+}}/.test(product.product_code)
  ));
  const adapterItems = assertions.expectInventoryRefresh(refreshResult, requiresProductCodes);
  const productCodes = adapterItems.slice(0, 4).map((item) => item.product_code);

  const storesResult = await apiClient.getStoresWithFilters(
    request,
    {},
    String(testData.sellerId),
    { 'a-tid': apiClient.createPostmanATid() },
    'amaze',
  );
  const { data: storeData, selectedStore, selectedStore2 } = assertions.expectStoreLookup(
    storesResult,
    scenario.storeSelection,
    testData.sellerId,
    Boolean(scenario.secondaryStoreProducts),
  );
  const sellerId = storeData.seller_id;
  const selectedStoreId = selectedStore.store_id;
  const selectedStore2Id = selectedStore2?.store_id;

  await addProducts(
    request,
    resolveTemplate(scenario.seedProducts, productCodes),
    selectedStoreId,
    sellerId,
  );

  const { snapshots, snapshotRequests } = await captureSnapshots(
    request,
    scenario,
    selectedStoreId,
    selectedStore2Id,
    sellerId,
    productCodes,
    { beforeCheckStock: true },
  );

  if (scenario.registerStore) {
    const registerResult = await apiClient.registerStore(
      request,
      scenario.registerStore,
      String(sellerId),
      { 'a-tid': apiClient.createPostmanATid() },
      'amaze',
    );
    assertions.expectRegisterStore(registerResult);
  }

  const checkStockResult = await apiClient.checkStock(
    request,
    toCheckStockProducts(scenario.checkStockProducts, selectedStoreId, selectedStore2Id),
    scenario.checkStockATid,
    0,
    'amaze',
  );
  assertions.expectCheckStockResponse(
    checkStockResult,
    scenario,
    snapshots,
    adapterItems,
  );

  for (const snapshotRequest of snapshotRequests) {
    const storeId = resolveStoreId(snapshotRequest.storeId, selectedStoreId, selectedStore2Id);
    const result = await apiClient.getStoreProducts(
      request,
      storeId,
      snapshotRequest.productId,
      String(sellerId),
      {
        aTid: apiClient.createPostmanATid(),
        includePagination: false,
        source: snapshotRequest.source,
        host: 'amaze',
      },
    );
    assertions.expectStoredProduct(
      result,
      snapshots.get(snapshotRequest.snapshotKey),
      adapterItems,
      scenario.thirdPartyProductIds?.includes(snapshotRequest.productId) || false,
      `get_store_products after check_stock for product ${snapshotRequest.productId}`,
    );
  }
}

test.describe('CompanyStore check_stock - Seller_id = 5', () => {
  for (const scenario of testData.scenarios) {
    test(scenario.title, async ({ request }) => {
      await runSeller5Scenario(request, scenario);
    });
  }
});
