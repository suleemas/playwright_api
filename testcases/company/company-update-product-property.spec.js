const { test } = require('@playwright/test');
const apiClient = require('../../commons/company/api-client');
const assertions = require('../../commons/company/assertions');
const {
  createTc01Data,
  createTc02Data,
  createTc03Data,
  createTc04Data,
  createTc05Data,
  createTc06Data,
  createTc07Data,
  createTc08Data,
} = require('../../dataset/company/company-update-data');

async function updateAndVerify(request, data, stepName) {
  const updateResult = await apiClient.updateProductProperty(request, data.productProperties);
  assertions.expectUpdateSuccess(updateResult, `${stepName}: update_product_property`);

  const getResult = await apiClient.getProductProperty(request, data.productIds);
  assertions.expectUpdatedProducts(getResult, data.expectedItems, `${stepName}: get_product_property`);
}

test.describe('CompanyStore update_product_property', () => {
  test('TC_01: Update product when product_id matches DB by replacing all properties (one item)', async ({ request }) => {
    await updateAndVerify(request, createTc01Data(), 'TC_01');
  });

  test('TC_02: Update products when product_id matches DB by replacing all properties (multiple items)', async ({ request }) => {
    await updateAndVerify(request, createTc02Data(), 'TC_02');
  });

  test('TC_03: Update items with matching product_id in DB and skip items without product_id', async ({ request }) => {
    await updateAndVerify(request, createTc03Data(), 'TC_03');
  });

  test('TC_04: Insert items with product_id not found in DB and skip items without product_id', async ({ request }) => {
    await updateAndVerify(request, createTc04Data(), 'TC_04');
  });

  test('TC_05: Insert new product when product_id does not exist in DB (one item)', async ({ request }) => {
    await updateAndVerify(request, createTc05Data(), 'TC_05');
  });

  test('TC_06: Insert and update products in the same request with mixed data types and special characters, supporting dynamic fields', async ({ request }) => {
    await updateAndVerify(request, createTc06Data(), 'TC_06');
  });

  test('TC_07: Skip items if product_id is missing or has an invalid type', async ({ request }) => {
    const data = createTc07Data();
    const updateResult = await apiClient.updateProductProperty(request, data.productProperties);
    assertions.expectUpdateSuccess(updateResult, 'TC_07: update_product_property');

    const getResult = await apiClient.getProductProperty(request, data.productIds);
    assertions.expectInvalidProductIds(getResult, 'TC_07: get_product_property');
  });

  test('TC_08: Duplicate product_id in request', async ({ request }) => {
    await updateAndVerify(request, createTc08Data(), 'TC_08');
  });
});
