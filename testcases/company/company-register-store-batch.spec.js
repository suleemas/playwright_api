const { expect, test } = require('@playwright/test');
const apiClient = require('../../commons/company/api-client');
const storeAssertions = require('../../commons/company/store-assertions');
const assertions = require('../../commons/company/register-store-batch-assertions');
const testData = require('../../dataset/company/company-register-store-batch-data');

test.describe('CompanyStore register_store_batch', () => {
  test('TC_01: reject existing store IDs and roll back all store changes', async ({ request }) => {
    const sellerId = '93';
    const storesResult = await apiClient.getStores(request, undefined, true, sellerId);
    const stores = storeAssertions.getStoresArray(storesResult, 'get_stores before register_store_batch');
    expect(stores.length, 'get_stores: at least two existing stores are required')
      .toBeGreaterThanOrEqual(2);
    const existingStores = stores.slice(0, 2);
    const data = testData.createExistingStoreConflictData(existingStores, Number(sellerId));

    const result = await apiClient.registerStoreBatch(request, data.stores, sellerId);
    assertions.expectBatchConflict(result, data.expectedMessage);

    for (const existingStore of existingStores) {
      const afterResult = await apiClient.getStores(
        request,
        existingStore.store_id,
        true,
        sellerId,
      );
      storeAssertions.expectStoreMatches(
        afterResult,
        existingStore.store_id,
        existingStore,
        `rollback verification for store ${existingStore.store_id}`,
      );
    }
  });

});
