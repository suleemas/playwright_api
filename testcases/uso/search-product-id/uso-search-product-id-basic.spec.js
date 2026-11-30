const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-product-id/api-client');
const assertions = require('../../../commons/uso/search-product-id/assertions');
const { USO_BASIC_DATA } = require('../../../dataset/uso/search-product-id/basic');
const { PRODUCT_IDS } = require('../../../dataset/uso/search-product-id/product-ids');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

test.describe('USO Search Product_id API - Basic (product_id validation + vector/name/description fallback)', () => {
  taggedTest(['smoke', 'regression'])('TC_01: product_id path param = 0 is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.INVALID_ZERO, USO_BASIC_DATA.emptyBody);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'Invalid product_id');
  });

  taggedTest(['regression'])('TC_02: product_id path param is negative and is rejected', async ({ request }) => {
    // Exact wording not separately confirmed on dev for the negative case --
    // soft-checks a non-empty failure message until confirmed.
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.INVALID_NEGATIVE, USO_BASIC_DATA.emptyBody);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null);
  });

  taggedTest(['regression'])('TC_03: product_id path param is non-numeric and is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.INVALID_NON_NUMERIC, USO_BASIC_DATA.emptyBody);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null);
  });

  taggedTest(['regression'])('TC_04: product_id path param exceeds max uint64 and is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.INVALID_ABOVE_MAX_UINT64, USO_BASIC_DATA.emptyBody);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null);
  });

  taggedTest(['smoke', 'regression'])("TC_05: uses the product's own vector when it exists, ignoring name/description", async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_BASIC_DATA.vectorIgnoresNameDescription);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, { limit: 3, offset: 0 });
  });

  taggedTest(['regression'])("TC_06: uses the product's own vector when the request body is empty", async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_BASIC_DATA.emptyBody);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['smoke', 'regression'])('TC_07: 400 when the product has no vector and no name/description is supplied', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITHOUT_VECTOR, USO_BASIC_DATA.emptyBody);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'Vector not found for this product and no name or description provided for fallback');
  });

  taggedTest(['regression'])('TC_08: falls back to keyword search on name when the product has no vector', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITHOUT_VECTOR, USO_BASIC_DATA.noVectorNameOnly);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_09: falls back to keyword search on description when the product has no vector', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITHOUT_VECTOR, USO_BASIC_DATA.noVectorDescriptionOnly);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_10: combines name + description when both are supplied and the product has no vector', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITHOUT_VECTOR, USO_BASIC_DATA.noVectorNameAndDescription);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, { limit: 3, offset: 0 });
  });

  taggedTest(['regression'])('TC_11: name exceeding 500 characters is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_BASIC_DATA.nameTooLong);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'name must be at most 500 characters');
  });

  taggedTest(['regression'])('TC_12: description exceeding 500 characters is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.WITH_VECTOR, USO_BASIC_DATA.descriptionTooLong);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'description must be at most 500 characters');
  });

  // --- AZP-24580 spec review (2026-10-28 sheet) additions below --- //
  // product_id is parsed as uint64 but accepts a decimal suffix as long as
  // every digit after the point is 0 ('123.0' / '123.00' == '123'); a
  // non-zero remainder or exponent notation is rejected (400) regardless of
  // the numeric value it would represent.

  taggedTest(['regression'])('TC_92: product_id path param with a zero-only decimal suffix (".0") resolves to the same product', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.VALID_DECIMAL_ZERO_SUFFIX, USO_BASIC_DATA.emptyBody);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_93: product_id path param with a zero-only decimal suffix (".00") resolves to the same product', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.VALID_DECIMAL_DOUBLE_ZERO_SUFFIX, USO_BASIC_DATA.emptyBody);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_94: product_id path param with a non-zero decimal remainder (".23") is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.INVALID_DECIMAL_REMAINDER, USO_BASIC_DATA.emptyBody);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'Invalid product_id');
  });

  taggedTest(['regression'])('TC_95: product_id path param in exponent notation (e.g. "1e5") is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchProductId(request, PRODUCT_IDS.INVALID_EXPONENT_FORMAT, USO_BASIC_DATA.emptyBody);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'Invalid product_id');
  });
});
