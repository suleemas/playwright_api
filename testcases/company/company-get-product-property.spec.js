const { test } = require('@playwright/test');
const apiClient = require('../../commons/company/api-client');
const assertions = require('../../commons/company/assertions');
const {
  createTc01Data,
  createTc03Data,
  createTc09Data,
  getCurrentProductId,
} = require('../../dataset/company/company-data');

test.describe('CompanyStore get_product_property', () => {
  test('TC_01: Verify preparing test data before request, then returning items in product_properties array when product_ids match data in DB', async ({ request }) => {
    const data = createTc01Data();
    const predata = await apiClient.updateProductProperty(request, data.productProperties);
    assertions.expectPredataAccepted(predata, 'TC_01: update_product_property predata');
    const result = await apiClient.getProductProperty(request, data.productIds);
    assertions.expectTc01(result, data.expectedItems);
  });

  test('TC_02: Verify that the API returns product_id only (no additional fields) when product_id does not exist in DB', async ({ request }) => {
    const result = await apiClient.getProductProperty(request, [9999908989]);
    assertions.expectTc02(result);
  });

  test('TC_03: Verify that in one request, product_id that exists in DB returns object with data, and product_id that does not exist returns only product_id', async ({ request }) => {
    const data = createTc03Data();
    const predata = await apiClient.updateProductProperty(request, data.productProperties);
    assertions.expectPredataAccepted(predata, 'TC_03: update_product_property predata');
    const result = await apiClient.getProductProperty(request, data.productIds);
    assertions.expectTc03(result, data.expectedItems);
  });

  test('TC_06: Verify that when product_ids is empty, the API returns success with empty product_properties', async ({ request }) => {
    const result = await apiClient.getProductProperty(request, []);
    assertions.expectTc06(result);
  });

  test('TC_08: Verify that when Seller-Id is invalid or not found in DB, the API returns product_properties with product_id only', async ({ request }) => {
    const result = await apiClient.getProductProperty(
      request,
      [getCurrentProductId()],
      '93123',
    );
    assertions.expectTc08(result);
  });

  test('TC_09: Verify handling of duplicate product_id in the same request', async ({ request }) => {
    const data = createTc09Data();
    const predata = await apiClient.updateProductProperty(request, data.productProperties);
    assertions.expectPredataAccepted(predata, 'TC_09: update_product_property predata');
    const result = await apiClient.getProductProperty(request, data.productIds);
    assertions.expectTc09(result, data.expectedItems);
  });
});
