const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-text/api-client');
const assertions = require('../../../commons/uso/search-text/assertions');
const { USO_IS_ALL_PRODUCTS_DATA } = require('../../../dataset/uso/search-text/is-all-products');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

test.describe('USO Search Text API - filter.is_all_products', () => {
  taggedTest(['regression'])('TC_42: is_all_products=1 returns products regardless of main/variant status', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_IS_ALL_PRODUCTS_DATA.isAllProductsOne);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_43: default (is_all_products omitted) filters down to main products only', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_IS_ALL_PRODUCTS_DATA.isAllProductsOmitted);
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

  taggedTest(['regression'])('TC_44: is_all_products=0 gives the same result as the default', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_IS_ALL_PRODUCTS_DATA.isAllProductsZero);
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

  taggedTest(['regression'])('TC_45: is_all_products=2 gives the same result as the default', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_IS_ALL_PRODUCTS_DATA.isAllProductsTwo);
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

  taggedTest(['regression'])('TC_46: is_all_products sent as JSON boolean true behaves like 1', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_IS_ALL_PRODUCTS_DATA.isAllProductsBoolTrue);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_47: is_all_products sent as JSON boolean false behaves like the default', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_IS_ALL_PRODUCTS_DATA.isAllProductsBoolFalse);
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

  taggedTest(['regression'])('TC_79: is_all_products as a quoted string ("1") is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_IS_ALL_PRODUCTS_DATA.isAllProductsString);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_79 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_80: is_all_products as a non-integer number (1.5) is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_IS_ALL_PRODUCTS_DATA.isAllProductsNonInteger);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_80 (message not yet confirmed with dev)' });
  });
});
