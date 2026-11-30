const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-text/api-client');
const assertions = require('../../../commons/uso/search-text/assertions');
const { USO_BRAND_DATA, USO_BRAND_RAW_DATA } = require('../../../dataset/uso/search-text/brand');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

test.describe('USO Search Text API - filter.brand_ids', () => {
  taggedTest(['regression'])('TC_35: brand_ids=[] (empty array) behaves like no brand filter at all', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_BRAND_DATA.brandIdsEmpty);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_36: brand_ids=[23] (single value) filters correctly', async ({ request }) => {
    // Value updated 2026-10-30 (real run, via Fuji): 23 is a confirmed real
    // brand_ids value for keyword 'นม' -- see the dataset file's header
    // comment.
    const { response, responseBody } = await apiClient.searchText(request, USO_BRAND_DATA.brandIdsSingle);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(item.brand_ids, 'every product should include brand 23').toContain(23);
      },
    });
  });

  taggedTest(['regression'])('TC_37: brand_ids=[23, 103] (multiple values) uses OR semantics', async ({ request }) => {
    // Values updated 2026-10-30 (real run, via Fuji): 23 and 103 are both
    // confirmed real brand_ids values for keyword 'นม' -- see the dataset
    // file's header comment.
    const { response, responseBody } = await apiClient.searchText(request, USO_BRAND_DATA.brandIdsMultiple);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        const matchesAny = (item.brand_ids || []).some((id) => [23, 103].includes(id));
        expect(matchesAny, 'every product should match brand 23 or 103').toBe(true);
      },
    });
  });

  taggedTest(['regression'])('TC_38: brand_ids containing a negative value is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_BRAND_DATA.brandIdsNegative);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.brand_ids values must be >= 0');
  });

  taggedTest(['regression'])('TC_39: brand_ids exceeding max array size (300) is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_BRAND_DATA.brandIdsTooMany);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.brand_ids must have at most 300 items');
  });

  taggedTest(['regression'])('TC_40: brand_ids with exactly 300 elements (upper boundary) is accepted', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_BRAND_DATA.brandIdsMaxBoundary);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_41: brand_ids not sent as an array is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_BRAND_DATA.brandIdsNotArray);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'Please provide valid brand_ids format');
  });

  // --- AZP-24580 spec review (2026-10-28 sheet) additions below --- //

  taggedTest(['regression'])('TC_82: filter.brand_ids containing a value above int64 max (9223372036854775807) is rejected', async ({ request }) => {
    // Sent as raw JSON text, not a JS object: JSON.stringify on a JS number
    // this large loses precision and would silently re-encode it as a
    // different value, which would not actually exercise the overflow check.
    const { response, responseBody } = await apiClient.searchTextRaw(request, USO_BRAND_RAW_DATA.brandIdsAboveMaxInt64);
    expect(response.status()).toBe(400);
    // Message confirmed 2026-10-29 (dev, via Fuji).
    assertions.expectValidationError(responseBody, 'filter.brand_ids values must be <= 9223372036854775807', { stepName: 'TC_82' });
  });
});
