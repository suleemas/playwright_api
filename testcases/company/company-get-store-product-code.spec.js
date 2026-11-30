const { expect, test } = require('@playwright/test');
const apiClient = require('../../commons/company/api-client');
const assertions = require('../../commons/company/get-store-product-code-assertions');
const testData = require('../../dataset/company/company-get-store-product-code-data');

test.describe('CompanyStore get_store_product_code', () => {
  test('TC_01: reject an unknown seller ID', async ({ request }) => {
    const result = await apiClient.getStoreProductCodes(
      request,
      testData.invalidSellerProductIds,
      testData.invalidSellerId,
    );
    assertions.expectFailure(result, /^seller_id:\s\d+\snot\sfound$/, 'TC_01');
  });

  test('TC_02: reject an empty product_ids array', async ({ request }) => {
    const result = await apiClient.getStoreProductCodes(
      request,
      testData.emptyProductIds,
      testData.SELLER_ID,
    );
    assertions.expectFailure(result, 'Invalid product_ids', 'TC_02');
  });

  test('TC_03: return empty product codes for unknown product IDs', async ({ request }) => {
    const result = await apiClient.getStoreProductCodes(
      request,
      testData.missingProductIds,
      testData.SELLER_ID,
      { 'store-id': testData.storeId },
    );
    const products = assertions.expectSuccess(result, 'TC_03');
    assertions.expectMissingCodes(products, 'TC_03');
  });

  test('TC_04: return empty codes only for unknown IDs in a mixed lookup', async ({ request }) => {
    const result = await apiClient.getStoreProductCodes(
      request,
      testData.mixedProductIds,
      testData.mixedSellerId,
    );
    const products = assertions.expectSuccess(result, 'TC_04');
    assertions.expectMixedCodes(products, testData.dummyProductIds, 'TC_04');
  });

  test('TC_05: return non-empty product codes for mapped product IDs', async ({ request }) => {
    const result = await apiClient.getStoreProductCodes(
      request,
      testData.mappedProductIds,
      testData.SELLER_ID,
    );
    const products = assertions.expectSuccess(result, 'TC_05');
    assertions.expectAllCodes(products, 'TC_05');
  });
});
