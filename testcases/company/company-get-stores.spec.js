const { expect, test } = require('@playwright/test');
const apiClient = require('../../commons/company/api-client');
const assertions = require('../../commons/company/get-stores-assertions');
const testData = require('../../dataset/company/company-get-stores-data');

async function getValidStoreId(request) {
  const result = await apiClient.getStoresWithFilters(
    request,
    { offset: 0, limit: testData.pageLimit },
    testData.SELLER_ID,
  );
  const data = assertions.expectSuccess(result, 'get_stores setup', { nonEmpty: true });
  return data.company_stores[0].store_id;
}

async function requestStores(request, filters, sellerId = testData.SELLER_ID) {
  return apiClient.getStoresWithFilters(request, filters, sellerId);
}

test.describe('CompanyStore get_stores', () => {
  test('TC_01: reject an invalid seller ID', async ({ request }) => {
    const result = await requestStores(
      request,
      { offset: 0, limit: 100 },
      testData.invalidSellerId,
    );
    assertions.expectSellerError(result, 'Invalid Seller-Id');
  });

  test('TC_02: return a store for a valid store ID', async ({ request }) => {
    const storeId = await getValidStoreId(request);
    const result = await requestStores(request, { store_id: storeId });
    const data = assertions.expectSuccess(result, 'TC_02', { nonEmpty: true });
    expect(data.company_stores.some((store) => store.store_id === storeId))
      .toBe(true);
    expect(data.total_store).toBeGreaterThan(0);
  });

  test('TC_03: return stores when the request body is empty', async ({ request }) => {
    const result = await requestStores(request, testData.filters.noBody);
    assertions.expectSuccess(result, 'TC_03', { nonEmpty: true });
  });

  test('TC_04: return the first page when offset is zero', async ({ request }) => {
    const result = await requestStores(request, testData.filters.offsetZero);
    const data = assertions.expectSuccess(result, 'TC_04 offset 0', { nonEmpty: true });
    assertions.expectTotalStoreMatchesPage(data, 'TC_04 offset 0');
  });

  test('TC_04: accept a positive offset', async ({ request }) => {
    const result = await requestStores(request, testData.filters.offsetPositive);
    assertions.expectSuccess(result, 'TC_04 offset > 0');
  });

  test('TC_05: accept a negative limit and return stores', async ({ request }) => {
    const result = await requestStores(request, testData.filters.limitNegative);
    const data = assertions.expectSuccess(result, 'TC_05 limit -1', { nonEmpty: true });
    assertions.expectTotalStoreMatchesPage(data, 'TC_05 limit -1');
  });

  test('TC_05: accept a zero limit', async ({ request }) => {
    const result = await requestStores(request, testData.filters.limitZero);
    const data = assertions.expectSuccess(result, 'TC_05 limit 0', {
      dataFields: ['seller_id'],
    });
    expect(data.seller_id).toBe(Number(testData.SELLER_ID));
    expect(typeof result.body.message).toBe('string');
  });

  test('TC_05: return the requested number of stores for a positive limit', async ({ request }) => {
    const result = await requestStores(
      request,
      { offset: 0, limit: testData.pageLimit },
    );
    const data = assertions.expectSuccess(result, 'TC_05 limit > 0');
    expect(data.company_stores).toHaveLength(testData.pageLimit);
    for (const store of data.company_stores) {
      expect(typeof store.store_id).toBe('number');
    }
  });

  test('TC_07: return a store for a valid store ID', async ({ request }) => {
    const storeId = await getValidStoreId(request);
    const result = await requestStores(request, { store_id: storeId });
    const data = assertions.expectSuccess(result, 'TC_07 valid store_id', { nonEmpty: true });
    expect(data.company_stores.some((store) => store.store_id === storeId))
      .toBe(true);
    expect(data.total_store).toBeGreaterThan(0);
  });

  test('TC_07: return an empty list for an invalid store ID', async ({ request }) => {
    const result = await requestStores(request, { store_id: testData.invalidStoreId });
    const data = assertions.expectSuccess(result, 'TC_07 invalid store_id');
    expect(data.company_stores).toEqual([]);
  });

  test('TC_08: accept an empty store_ids array', async ({ request }) => {
    const result = await requestStores(request, { store_ids: [] });
    assertions.expectSuccess(result, 'TC_08 empty store_ids');
  });

  for (const status of [0, 1]) {
    test(`TC_09: filter stores by status ${status}`, async ({ request }) => {
      const result = await requestStores(request, {
        offset: 0,
        limit: 100,
        status,
      });
      const data = assertions.expectSuccess(result, `TC_09 status ${status}`);
      for (const store of data.company_stores) {
        expect(store.status, `store ${store.store_id} status`).toBe(status);
      }
    });
  }

  test('TC_10: accept query_trade_area 0 for a valid store', async ({ request }) => {
    const storeId = await getValidStoreId(request);
    const result = await requestStores(request, {
      store_id: storeId,
      ...testData.filters.queryTradeAreaZero,
    });
    const data = assertions.expectSuccess(result, 'TC_10 query_trade_area 0');
    expect(data.company_stores.some((store) => store.store_id === storeId))
      .toBe(true);
  });

  test('TC_10: include delivery types when query_trade_area is 1', async ({ request }) => {
    const result = await requestStores(request, testData.filters.queryTradeAreaOne);
    const data = assertions.expectSuccess(result, 'TC_10 query_trade_area 1');
    assertions.expectDeliveryTypes(data, 'TC_10 query_trade_area 1');
  });

  test('TC_10: accept query_trade_area values greater than 1', async ({ request }) => {
    const result = await requestStores(request, testData.filters.queryTradeAreaAboveOne);
    const data = assertions.expectSuccess(result, 'TC_10 query_trade_area > 1');
    assertions.expectDeliveryTypes(data, 'TC_10 query_trade_area > 1');
  });

  test('TC_11: return stores when has_store_code is omitted', async ({ request }) => {
    const result = await requestStores(request, testData.filters.noBody);
    assertions.expectSuccess(result, 'TC_11 has_store_code 0');
  });

  test('TC_11: return stores with a store_code when has_store_code is 1', async ({ request }) => {
    const result = await requestStores(request, testData.filters.hasStoreCodeOne);
    const data = assertions.expectSuccess(result, 'TC_11 has_store_code 1');
    assertions.expectStoreCodes(data, 'TC_11 has_store_code 1');
  });

  test('TC_11: return stores with a store_code when has_store_code is greater than 1', async ({ request }) => {
    const result = await requestStores(request, testData.filters.hasStoreCodeAboveOne);
    const data = assertions.expectSuccess(result, 'TC_11 has_store_code > 1');
    assertions.expectStoreCodes(data, 'TC_11 has_store_code > 1');
  });

});
