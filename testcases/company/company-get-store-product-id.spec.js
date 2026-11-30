const { expect, test } = require('@playwright/test');
const apiClient = require('../../commons/company/api-client');
const assertions = require('../../commons/company/get-store-product-id-assertions');
const testData = require('../../dataset/company/company-get-store-product-id-data');

test.describe('CompanyStore get_store_product_id', () => {
  test('TC_01: reject an unknown seller ID', async ({ request }) => {
    const result = await apiClient.getStoreProductIds(
      request,
      testData.invalidSellerProductCodes,
      testData.invalidSellerId,
    );
    assertions.expectInvalidSeller(result);
  });

  test('TC_02: return an empty product list for an empty product_codes array', async ({ request }) => {
    const result = await apiClient.getStoreProductIds(
      request,
      testData.emptyProductCodes,
      testData.SELLER_ID,
    );
    const products = assertions.expectSuccess(result, 'TC_02');
    expect(products).toEqual([]);
  });

  test('TC_03: return -1 for product codes that are not in the database', async ({ request }) => {
    const result = await apiClient.getStoreProductIds(
      request,
      testData.missingProductCodes,
      testData.SELLER_ID,
    );
    const products = assertions.expectSuccess(result, 'TC_03');
    assertions.expectAllMissing(products, 'TC_03');
  });

  test('TC_04: map only missing codes to -1 in a mixed list', async ({ request }) => {
    const result = await apiClient.getStoreProductIds(
      request,
      testData.mixedProductCodes,
      testData.SELLER_ID,
    );
    const products = assertions.expectSuccess(result, 'TC_04');
    assertions.expectProductsNotEmpty(products, 'TC_04');
  });

  test('TC_05: return valid product IDs for mapped product codes', async ({ request }) => {
    const result = await apiClient.getStoreProductIds(
      request,
      testData.mappedProductCodes,
      testData.SELLER_ID,
    );
    const products = assertions.expectSuccess(result, 'TC_05');
    assertions.expectProductsNotEmpty(products, 'TC_05');
  });
});
