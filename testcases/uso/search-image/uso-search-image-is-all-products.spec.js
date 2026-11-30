const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-image/api-client');
const assertions = require('../../../commons/uso/search-image/assertions');
const { USO_IS_ALL_PRODUCTS_DATA } = require('../../../dataset/uso/search-image/is-all-products');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

test.describe('USO Search Image API - is_all_products', () => {
  taggedTest(['regression'])('TC_52: is_all_products=1 returns products regardless of main/variant status', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_IS_ALL_PRODUCTS_DATA.isAllProductsOne);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_53: default (is_all_products not provided) filters down to main products only', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_IS_ALL_PRODUCTS_DATA.isAllProductsOmitted);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        if ('is_main_product' in item) {
          expect(item.is_main_product, 'default should only return main products').toBe(true);
        }
      },
    });
  });

  taggedTest(['regression'])('TC_54: is_all_products=0 gives the same result as the default', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_IS_ALL_PRODUCTS_DATA.isAllProductsZero);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        if ('is_main_product' in item) {
          expect(item.is_main_product).toBe(true);
        }
      },
    });
  });

  taggedTest(['regression'])('TC_55: is_all_products=2 gives the same result as the default (not exactly 1)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_IS_ALL_PRODUCTS_DATA.isAllProductsTwo);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        if ('is_main_product' in item) {
          expect(item.is_main_product).toBe(true);
        }
      },
    });
  });

  taggedTest(['regression'])('TC_56: is_all_products sent as JSON boolean true behaves like 1', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_IS_ALL_PRODUCTS_DATA.isAllProductsBoolTrue);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_57: is_all_products sent as JSON boolean false behaves like 0/default', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_IS_ALL_PRODUCTS_DATA.isAllProductsBoolFalse);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        if ('is_main_product' in item) {
          expect(item.is_main_product).toBe(true);
        }
      },
    });
  });

  // --- AZP-24580 spec review (2026-10-28 sheet) additions below --- //

  taggedTest(['regression'])('TC_89: is_all_products as a quoted string ("1") is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_IS_ALL_PRODUCTS_DATA.isAllProductsString);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_89 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_90: is_all_products as a non-integer number (1.5) is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_IS_ALL_PRODUCTS_DATA.isAllProductsNonInteger);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_90 (message not yet confirmed with dev)' });
  });
});
