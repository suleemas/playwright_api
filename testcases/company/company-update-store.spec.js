const { expect, test } = require('@playwright/test');
const apiClient = require('../../commons/company/api-client');
const assertions = require('../../commons/company/update-store-assertions');
const testData = require('../../dataset/company/company-update-store-data');

test.describe('CompanyStore update_store', () => {
  test('TC_01: reject a store ID that does not match the URL', async ({ request }) => {
    const result = await apiClient.updateStore(
      request,
      testData.invalidStorePathId,
      testData.createUpdatePayload({ storeId: testData.mismatchedStoreId }),
    );
    assertions.expectUpdateFailure(result, 'TC_01 store_id mismatch', 'Store ID mismatch');
  });

  test('TC_01: reject a seller ID that does not match the request header', async ({ request }) => {
    const result = await apiClient.updateStore(
      request,
      testData.invalidStorePathId,
      testData.createUpdatePayload({ sellerId: 939 }),
    );
    assertions.expectUpdateFailure(result, 'TC_01 seller_id mismatch', 'Seller ID mismatch');
  });

  test('TC_02: reject a delivery type name longer than 100 characters', async ({ request }) => {
    const deliveryTypes = testData.deliveryTypes.map((deliveryType) => ({ ...deliveryType }));
    deliveryTypes[0].name = 'x'.repeat(101);
    const result = await apiClient.updateStore(
      request,
      testData.invalidStorePathId,
      testData.createUpdatePayload({ deliveryTypes }),
    );
    assertions.expectUpdateFailure(result, 'TC_02 long delivery type name');
  });

  test('TC_03: reject duplicate delivery type IDs', async ({ request }) => {
    const deliveryTypes = [
      { id: 3, name: 'B2B' },
      { id: 3, name: 'CCND' },
      { id: 2, name: 'HDND' },
    ];
    const result = await apiClient.updateStore(
      request,
      testData.invalidStorePathId,
      testData.createUpdatePayload({ deliveryTypes }),
    );
    assertions.expectUpdateFailure(result, 'TC_03 duplicate delivery type IDs');
  });

  test('TC_06: reject a zero delivery type ID', async ({ request }) => {
    const deliveryTypes = [
      { id: 0, name: 'B2B' },
      ...testData.deliveryTypes.slice(1).map((deliveryType) => ({ ...deliveryType })),
    ];
    const result = await apiClient.updateStore(
      request,
      testData.invalidStorePathId,
      testData.createUpdatePayload({ deliveryTypes }),
    );
    assertions.expectUpdateFailure(
      result,
      'TC_06 zero delivery type ID',
      "Key: 'StoreUpdateReq.DeliveryTypes[0].Id' Error:Field validation for 'Id' failed on the 'required' tag",
    );
  });

  test('TC_08: read the Redis-cached store', async ({ request }) => {
    const result = await apiClient.getStoresWithFilters(
      request,
      { store_id: testData.redisStoreId },
      testData.SELLER_ID,
    );
    assertions.expectSuccess(result, 'TC_08 get_stores');
  });

});
