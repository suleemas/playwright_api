const { expect, test } = require('@playwright/test');
const apiClient = require('../../commons/company/api-client');
const assertions = require('../../commons/company/inventory-assertions');
const testData = require('../../dataset/company/company-increase-qty-data');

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
    snapshots.push(assertions.expectProductList(result, product.product_id, 'get_store_products before increase'));
  }

  return { store, snapshots };
}

function increaseRequest(storeId, increments) {
  return increments.map((increment) => ({
    seller_id: 93,
    ...(increment.includeStoreId ? { store_id: storeId } : {}),
    product_id: increment.product_id,
    qty: increment.qty,
  }));
}

async function verifyStoredProducts(request, storeId, data, snapshots) {
  for (const [index, product] of data.seedProducts.entries()) {
    const increments = data.increments.filter(
      (increment) => increment.product_id === product.product_id,
    );
    if (increments.length === 0) continue;

    const result = await apiClient.getStoreProducts(request, storeId, product.product_id);
    const actual = assertions.expectProductList(result, product.product_id, 'get_store_products after increase');
    const before = snapshots[index];

    if (!data.inventoryMode) {
      assertions.expectProductUnchanged(before, actual, `product ${product.product_id}`);
      continue;
    }

    for (const increment of increments) {
      assertions.expectStoredQuantity(actual, before, increment, data.inventoryMode, `product ${product.product_id}`);
    }
    const mutableFields = data.inventoryMode === 'qty_limit'
      ? ['qty_limit', 'remain_qty']
      : data.inventoryMode === 'qty'
        ? ['qty', 'remain_qty']
        : data.inventoryMode === 'unchanged'
          ? []
          : before.price_flashsale > 0
            ? ['qty_limit', 'remain_qty']
            : ['qty', 'remain_qty'];
    assertions.expectProductUnchanged(before, actual, `product ${product.product_id}`, mutableFields);
  }
}

test.describe('CompanyStore increase_qty', () => {
  test('TC_01: verify Use qty_limit When in DB price_flashsale > 0', async ({ request }) => {
    const data = testData.createTc01Data();
    const { store, snapshots } = await prepareInventory(request, data);
    const snapshot = snapshots[0];
    expect(snapshot.price_flashsale).toBeGreaterThan(0);

    const result = await apiClient.increaseQty(
      request,
      increaseRequest(store.store_id, data.increments),
    );
    assertions.expectIncreaseSuccess(
      result,
      store.store_id,
      data.increments,
      snapshots,
      data.expectedRemainQty,
    );
    await verifyStoredProducts(request, store.store_id, data, snapshots);
  });

  test('TC_02: verify Use qty When in DB price_flashsale <= 0 or null', async ({ request }) => {
    const data = testData.createTc02Data();
    const { store, snapshots } = await prepareInventory(request, data);
    snapshots.forEach((snapshot) => expect(snapshot.price_flashsale).toBeLessThanOrEqual(0));

    const result = await apiClient.increaseQty(
      request,
      increaseRequest(store.store_id, data.increments),
    );
    assertions.expectIncreaseSuccess(
      result,
      store.store_id,
      data.increments,
      snapshots,
      data.expectedRemainQty,
    );
    await verifyStoredProducts(request, store.store_id, data, snapshots);
  });

  test('TC_03: Verify error is returned when product_id is not found in DB', async ({ request }) => {
    const data = testData.createTc03Data();
    const { store } = await prepareInventory(request, data);
    const result = await apiClient.increaseQty(
      request,
      increaseRequest(store.store_id, data.increments),
    );
    assertions.expectIncreaseError(
      result,
      store.store_id,
      data.expectedError,
      data.expectedProducts,
    );
  });

  test('TC_04: Verify system handles some product_id not found in DB', async ({ request }) => {
    const data = testData.createTc04Data();
    const { store, snapshots } = await prepareInventory(request, data);
    const result = await apiClient.increaseQty(
      request,
      increaseRequest(store.store_id, data.increments),
    );
    assertions.expectIncreaseError(
      result,
      store.store_id,
      data.expectedError,
      data.expectedProducts,
    );
    await verifyStoredProducts(request, store.store_id, data, snapshots);
  });

  test('TC_05: Verify no change when in body qty = 0', async ({ request }) => {
    const data = testData.createTc05Data();
    const { store, snapshots } = await prepareInventory(request, data);
    const result = await apiClient.increaseQty(
      request,
      increaseRequest(store.store_id, data.increments),
    );
    assertions.expectIncreaseSuccess(
      result,
      store.store_id,
      data.increments,
      snapshots,
      data.expectedRemainQty,
    );
    await verifyStoredProducts(request, store.store_id, data, snapshots);
  });

  test('TC_07: Verify Body duplicate product_id in request', async ({ request }) => {
    const data = testData.createTc07Data();
    const { store, snapshots } = await prepareInventory(request, data);
    const result = await apiClient.increaseQty(
      request,
      increaseRequest(store.store_id, data.increments),
    );
    assertions.expectIncreaseError(result, store.store_id, data.expectedError);
    await verifyStoredProducts(request, store.store_id, data, snapshots);
  });

  test('TC_08: Verify Body qty can be increased even if seller is not active in DB', async ({ request }) => {
    const data = testData.createTc08Data();
    const { store, snapshots } = await prepareInventory(request, data);
    const result = await apiClient.increaseQty(
      request,
      increaseRequest(store.store_id, data.increments),
    );
    assertions.expectIncreaseSuccess(
      result,
      store.store_id,
      data.increments,
      snapshots,
      data.expectedRemainQty,
    );
    await verifyStoredProducts(request, store.store_id, data, snapshots);
  });

  test('TC_09: Verify error when Body qty < 0', async ({ request }) => {
    const data = testData.createTc09Data();
    const { store, snapshots } = await prepareInventory(request, data);
    const result = await apiClient.increaseQty(
      request,
      increaseRequest(store.store_id, data.increments),
    );
    assertions.expectIncreaseError(result, store.store_id, data.expectedError);
    await verifyStoredProducts(request, store.store_id, data, snapshots);
  });
});
