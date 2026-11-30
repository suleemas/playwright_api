const { test } = require('@playwright/test');
const apiClient = require('../../commons/company/api-client');
const assertions = require('../../commons/company/decrease-qty-assertions');
const testData = require('../../dataset/company/company-decrease-qty-data');

async function prepareInventory(request, data) {
  const storesResult = await apiClient.getStores(request, undefined, false);
  const store = assertions.expectStoreList(storesResult, data.storeStatus);

  if (data.seedProducts.length > 0) {
    const seedResult = await apiClient.addProductsStore(
      request,
      store.store_id,
      data.seedProducts,
    );
    assertions.expectHttpStatus(seedResult, 200, 'add_products_store');
  }

  const snapshots = [];
  for (const product of data.seedProducts) {
    const result = await apiClient.getStoreProducts(request, store.store_id, product.product_id);
    snapshots.push(
      assertions.expectProductList(result, product.product_id, 'get_store_products before decrease'),
    );
  }

  return { store, snapshots };
}

function decreaseRequest(storeId, decreases) {
  return decreases.map((decrease) => ({
    seller_id: 93,
    ...(decrease.includeStoreId ? { store_id: storeId } : {}),
    product_id: decrease.product_id,
    qty: decrease.qty,
  }));
}

async function verifyStoredProducts(request, storeId, data, snapshots) {
  for (const [index, product] of data.seedProducts.entries()) {
    const decrease = data.decreases.find((item) => item.product_id === product.product_id);
    if (!decrease) continue;

    const result = await apiClient.getStoreProducts(request, storeId, product.product_id);
    const actual = assertions.expectProductList(
      result,
      product.product_id,
      'get_store_products after decrease',
    );
    const before = snapshots[index];

    if (data.inventoryMode === 'decrease') {
      assertions.expectStoredDecrease(actual, before, decrease, `product ${product.product_id}`);
    } else {
      assertions.expectProductUnchanged(before, actual, `product ${product.product_id}`);
    }
  }
}

async function runSuccessfulDecrease(request, data) {
  const { store, snapshots } = await prepareInventory(request, data);
  const result = await apiClient.decreaseQty(
    request,
    decreaseRequest(store.store_id, data.decreases),
  );
  assertions.expectDecreaseSuccess(
    result,
    store.store_id,
    data.decreases,
    snapshots,
    (snapshot, decrease) => (
      snapshot.price_flashsale > 0
        ? snapshot.qty_limit - decrease.qty
        : snapshot.qty - decrease.qty
    ),
  );
  await verifyStoredProducts(request, store.store_id, data, snapshots);
}

async function runRejectedDecrease(request, data) {
  const { store, snapshots } = await prepareInventory(request, data);
  const result = await apiClient.decreaseQty(
    request,
    decreaseRequest(store.store_id, data.decreases),
  );
  assertions.expectDecreaseError(
    result,
    store.store_id,
    data.expectedError,
    data.expectedProducts,
  );
  await verifyStoredProducts(request, store.store_id, data, snapshots);
}

test.describe('CompanyStore decrease_qty', () => {
  test('TC_01: verify Use qty_limit When in DB price_flashsale > 0', async ({ request }) => {
    await runSuccessfulDecrease(request, testData.createTc01Data());
  });

  test('TC_02: verify Use qty When in DB price_flashsale <= 0 or null', async ({ request }) => {
    await runSuccessfulDecrease(request, testData.createTc02Data());
  });

  test('TC_03: Verify error is returned when product_id is not found in DB', async ({ request }) => {
    await runRejectedDecrease(request, testData.createTc03Data());
  });

  test('TC_04: Verify system handles some product_id not found in DB', async ({ request }) => {
    await runRejectedDecrease(request, testData.createTc04Data());
  });

  test('TC_05: Verify no change when in body qty = 0', async ({ request }) => {
    await runSuccessfulDecrease(request, testData.createTc05Data());
  });

  test('TC_07: Verify Body duplicate product_id in request', async ({ request }) => {
    await runRejectedDecrease(request, testData.createTc07Data());
  });

  test('TC_08: Verify Body qty can be decreased even if seller is not active in DB', async ({ request }) => {
    await runSuccessfulDecrease(request, testData.createTc08Data());
  });

  test('TC_09: Verify error when Body qty < 0', async ({ request }) => {
    await runRejectedDecrease(request, testData.createTc09Data());
  });

  test('TC_10: Some products have qty more than stock in DB', async ({ request }) => {
    await runRejectedDecrease(request, testData.createTc10Data());
  });
});
