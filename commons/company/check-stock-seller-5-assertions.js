const { expect, setAssertionEndpoint } = require('../../report/expect-report');

function expectHttp200(result, stepName) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), `${stepName}: HTTP status`).toBe(200);
}

function expectInventoryRefresh(result, requireProductCodes) {
  expectHttp200(result, '1688 inventory refresh');
  const items = result.body.data?.items;
  expect(Array.isArray(items), '1688 inventory refresh: data.items should be an array').toBe(true);
  expect(items.length, '1688 inventory refresh: data.items should not be empty').toBeGreaterThan(0);

  if (requireProductCodes) {
    expect(items.length, '1688 inventory refresh: four product codes are required')
      .toBeGreaterThanOrEqual(4);
    for (let index = 0; index < 4; index += 1) {
      expect(typeof items[index].product_code, `1688 item ${index + 1}: product_code type`)
        .toBe('string');
      expect(items[index].product_code, `1688 item ${index + 1}: product_code`)
        .not.toBe('');
    }
  }

  return items;
}

function expectStoreLookup(result, storeSelection, expectedSellerId, requireSecondaryStore = false) {
  expectHttp200(result, 'get_stores');
  const data = result.body.data;
  expect(data.seller_id, 'get_stores: seller_id').toBe(expectedSellerId);
  expect(Array.isArray(data.company_stores), 'get_stores: company_stores should be an array')
    .toBe(true);

  let selectedStore;
  if (storeSelection === 'emptyCodeStore') {
    selectedStore = data.company_stores.find((store) => store.store_id === 28073);
    expect(selectedStore, 'get_stores: store_id 28073 should exist').toBeDefined();
    expect(selectedStore.store_code, 'get_stores: store_id 28073 store_code').toBe('');
  } else {
    selectedStore = data.company_stores.find((store) => store.store_code !== '');
    expect(selectedStore, 'get_stores: a store with a non-empty store_code should exist')
      .toBeDefined();
  }

  let selectedStore2;
  if (requireSecondaryStore) {
    selectedStore2 = data.company_stores.find((store) => (
      store.store_id !== selectedStore.store_id
      && store.store_code !== ''
    ));
    expect(selectedStore2, 'get_stores: a second store with a non-empty store_code should exist')
      .toBeDefined();
  }

  return { data, selectedStore, selectedStore2 };
}

function expectProductsArray(data, stepName) {
  expect(data, `${stepName}: response data should exist`).toBeTruthy();
  expect(Array.isArray(data.products), `${stepName}: data.products should be an array`).toBe(true);
  expect(data.products.length, `${stepName}: data.products should not be empty`)
    .toBeGreaterThan(0);
}

function expectSnapshotResponse(result, stepName) {
  expectHttp200(result, stepName);
  expectProductsArray(result.body.data, stepName);
  return result.body.data.products[0];
}

function getAdapterItem(items, productCode, stepName) {
  const item = items.find((candidate) => candidate.product_code === productCode);
  expect(item, `${stepName}: matching 1688 item for ${productCode}`).toBeDefined();
  return item;
}

function resolveExpectedValue(path, snapshot, adapterItem) {
  const [source, field] = path.split('.');
  if (source === 'snapshot') return snapshot[field];
  if (source === 'adapter') return adapterItem[field];
  throw new Error(`Unsupported expected-value source: ${path}`);
}

function expectCheckStockEntity(actual, expected, snapshots, adapterItems, stepName, isChild) {
  expect(actual, `${stepName}: response item should exist`).toBeTruthy();
  const snapshot = snapshots.get(expected.snapshotKey);
  expect(snapshot, `${stepName}: snapshot ${expected.snapshotKey} should exist`).toBeDefined();
  const adapterItem = expected.mode === 'thirdParty'
    ? getAdapterItem(adapterItems, actual.product_code, stepName)
    : undefined;
  const source = expected.mode === 'thirdParty' ? adapterItem : snapshot;

  expect(actual.price_base, `${stepName}: price_base`).toBe(source.price_base);
  expect(actual.product_code, `${stepName}: product_code`).toBe(source.product_code);
  expect(actual.price_sale, `${stepName}: price_sale`).toBe(source.price_sale);
  expect(actual.qty, `${stepName}: qty`)
    .toBe(resolveExpectedValue(expected.qtyFrom, snapshot, adapterItem));
  expect(actual.qty_original, `${stepName}: qty_original`)
    .toBe(resolveExpectedValue(expected.qtyOriginalFrom, snapshot, adapterItem));
  expect(actual.status, `${stepName}: status`).toBe(source.status);
  if (!isChild) {
    expect(actual.slab_prices, `${stepName}: slab_prices`).toEqual(source.slab_prices);
  }
}

function expectCheckStockResponse(result, scenario, snapshots, adapterItems) {
  expectHttp200(result, 'check_stock');
  expectProductsArray(result.body.data, 'check_stock');
  const actualProducts = result.body.data.products;
  expect(actualProducts.length, 'check_stock: product count')
    .toBe(scenario.expectedProducts.length);

  scenario.expectedProducts.forEach((expectedProduct, productIndex) => {
    const stepName = `check_stock product ${productIndex + 1}`;
    const actualProduct = actualProducts[productIndex];
    expectCheckStockEntity(
      actualProduct,
      expectedProduct,
      snapshots,
      adapterItems,
      stepName,
      false,
    );

    if (expectedProduct.children.length > 0) {
      expect(Array.isArray(actualProduct.child_products), `${stepName}: child_products`)
        .toBe(true);
      expect(actualProduct.child_products.length, `${stepName}: child_products count`)
        .toBe(expectedProduct.children.length);
      expectedProduct.children.forEach((expectedChild, childIndex) => {
        expectCheckStockEntity(
          actualProduct.child_products[childIndex],
          expectedChild,
          snapshots,
          adapterItems,
          `${stepName} child ${childIndex + 1}`,
          true,
        );
      });
    }
  });
}

function expectStoredProduct(result, snapshot, adapterItems, useThirdParty, stepName) {
  expectHttp200(result, stepName);
  expectProductsArray(result.body.data, stepName);
  const product = result.body.data.products[0];
  const adapterItem = useThirdParty
    ? getAdapterItem(adapterItems, product.product_code, stepName)
    : undefined;
  const expectedSyncedFields = useThirdParty ? adapterItem : snapshot;

  expect(product.price_base, `${stepName}: price_base`).toBe(expectedSyncedFields.price_base);
  expect(product.product_code, `${stepName}: product_code`).toBe(expectedSyncedFields.product_code);
  expect(product.price_sale, `${stepName}: price_sale`).toBe(expectedSyncedFields.price_sale);
  expect(product.qty, `${stepName}: qty`).toBe(expectedSyncedFields.qty);
  expect(product.status, `${stepName}: status`).toBe(expectedSyncedFields.status);
  expect(product.slab_prices, `${stepName}: slab_prices`).toEqual(expectedSyncedFields.slab_prices);

  for (const field of [
    'product_id',
    'price_flashsale',
    'qty_original',
    'qty_limit',
    'qty_limit_original',
    'flashsale_startdate',
    'flashsale_enddate',
    'sale_startdate',
    'sale_enddate',
    'cb1',
  ]) {
    expect(product[field], `${stepName}: ${field} should remain unchanged`).toEqual(snapshot[field]);
  }
}

function expectRegisterStore(result) {
  expectHttp200(result, 'register_store');
}

module.exports = {
  expectHttp200,
  expectInventoryRefresh,
  expectStoreLookup,
  expectSnapshotResponse,
  expectCheckStockResponse,
  expectStoredProduct,
  expectRegisterStore,
};
