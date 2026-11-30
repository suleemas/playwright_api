const { test } = require('@playwright/test');
const apiClient = require('../../commons/company/api-client');
const assertions = require('../../commons/company/store-assertions');
const {
  createTc01Data,
  createTc02Data,
  createTc03Data,
  createTc04Data,
  createTc06Data,
} = require('../../dataset/company/company-store-data');

async function registerStores(request, stores) {
  for (const store of stores) {
    const result = await apiClient.registerStore(request, store);
    assertions.expectRegistrationSuccess(result, store.store_id);
  }
}

async function verifyStores(request, data, stepName, options = {}) {
  for (const [index, expected] of data.expectedStores.entries()) {
    const result = await apiClient.getStores(
      request,
      expected.store_id,
      options.includePagination !== false,
    );
    assertions.expectStoreMatches(
      result,
      expected.store_id,
      expected,
      `${stepName}: get_stores ${index + 1}`,
      {
        exactKeys: options.exactKeys,
        forbiddenFields: data.forbiddenFields,
      },
    );
  }
}

test.describe('CompanyStore merge_store_batch', () => {
  test('TC_01: Update single store that exists in DB and verify successful_update = 1', async ({ request }) => {
    const data = createTc01Data();
    await registerStores(request, data.registrationStores);

    const mergeResult = await apiClient.mergeStoreBatch(request, data.stores);
    assertions.expectMergeResult(mergeResult, 'TC_01: merge_store_batch', {
      expectedTotal: 1,
      expectedSuccess: 1,
      expectedFailedIds: [],
    });

    await verifyStores(request, data, 'TC_01', { includePagination: false });
  });

  test('TC_02: Update multiple existing stores in DB with unknown fields and verify successful_update > 1', async ({ request }) => {
    const data = createTc02Data();
    await registerStores(request, data.registrationStores);

    const mergeResult = await apiClient.mergeStoreBatch(request, data.stores);
    assertions.expectMergeResult(mergeResult, 'TC_02: merge_store_batch', {
      expectedTotal: 3,
      expectedSuccess: 3,
      expectedFailedIds: [],
    });

    await verifyStores(request, data, 'TC_02', { exactKeys: true });
  });

  test('TC_03: Update store with delivery_types containing unknown fields', async ({ request }) => {
    const data = createTc03Data();
    await registerStores(request, data.registrationStores);

    const mergeResult = await apiClient.mergeStoreBatch(request, data.stores);
    assertions.expectMergeResult(mergeResult, 'TC_03: merge_store_batch', {
      expectedTotal: 1,
      expectedSuccess: 1,
      expectedFailedIds: [],
    });

    await verifyStores(request, data, 'TC_03', {
      exactKeys: true,
      includePagination: false,
    });
  });

  test('TC_04: Update 3 stores where one store_id does not exist in DB', async ({ request }) => {
    const data = createTc04Data();
    await registerStores(request, data.registrationStores);

    const mergeResult = await apiClient.mergeStoreBatch(request, data.stores);
    assertions.expectMergeResult(mergeResult, 'TC_04: merge_store_batch', {
      expectedTotal: 3,
      expectedSuccess: data.successfulUpdateCount,
      expectedFailedCount: data.failedStoreCount,
    });

    await verifyStores(request, data, 'TC_04', { exactKeys: true });
    const missingResult = await apiClient.getStores(request, data.missingStoreId);
    assertions.expectStoreMissing(
      missingResult,
      data.missingStoreId,
      'TC_04: get_stores missing ID',
    );
  });

  test('TC_06: Update 3 stores where all store_ids do not exist in DB', async ({ request }) => {
    const data = createTc06Data();
    const mergeResult = await apiClient.mergeStoreBatch(request, data.stores, data.sellerId);
    assertions.expectMergeResult(mergeResult, 'TC_06: merge_store_batch');

    for (const storeId of data.storeIds) {
      const getResult = await apiClient.getStores(request, storeId, true, data.sellerId);
      assertions.expectStoreMissing(
        getResult,
        storeId,
        `TC_06: get_stores ${storeId}`,
        true,
      );
    }
  });
});
