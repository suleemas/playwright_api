const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-text/api-client');
const assertions = require('../../../commons/uso/search-text/assertions');
const { USO_FILTERS_DATA, USO_FILTERS_RAW_DATA } = require('../../../dataset/uso/search-text/filters');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

test.describe('USO Search Text API - Filters', () => {
  taggedTest(['regression'])('TC_13: filter.status=ACTIVE returns only active products (status "A")', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_FILTERS_DATA.statusActive);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(item.status, 'every product should have status "A" for filter.status=ACTIVE').toBe('A');
      },
    });
  });

  taggedTest(['regression'])('TC_14: filter.status longer than 10 characters is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_FILTERS_DATA.statusTooLong);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.status must be at most 10 characters');
  });

  taggedTest(['regression'])('TC_15: filter.seller_id filters results to that seller', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_FILTERS_DATA.sellerIdValid);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(item.seller_id, 'every product should have seller_id=2').toBe(2);
      },
    });
  });

  taggedTest(['regression'])('TC_16: filter.seller_id below the minimum (0) is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_FILTERS_DATA.sellerIdBelowMin);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.seller_id must be >= 1');
  });

  taggedTest(['regression'])('TC_17: filter.seller_id above max uint64 is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_FILTERS_DATA.sellerIdAboveMaxUint64);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'Please provide a valid seller_id');
  });

  taggedTest(['regression'])('TC_18: filter.category_ids as an array uses OR semantics', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_FILTERS_DATA.categoryIdsOr);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        const matchesAny = item.category_ids.some((id) => [1, 2].includes(id));
        expect(matchesAny, 'every product should match category 1 or 2').toBe(true);
      },
    });
  });

  taggedTest(['regression'])('TC_19: filter.category_ids containing a negative value is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_FILTERS_DATA.categoryIdsNegative);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.category_ids values must be >= 0');
  });

  taggedTest(['regression'])('TC_20: filter.category_ids array with more than 300 elements is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_FILTERS_DATA.categoryIdsTooMany);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.category_ids must have at most 300 items');
  });

  taggedTest(['regression'])('TC_21: filter.min_score boundary values 0 and 100 are both accepted', async ({ request }) => {
    const zero = await apiClient.searchText(request, USO_FILTERS_DATA.minScoreZero);
    expect(zero.response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(zero.responseBody, { stepName: 'TC_21 (min_score=0)' });

    const hundred = await apiClient.searchText(request, USO_FILTERS_DATA.minScoreHundred);
    expect(hundred.response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(hundred.responseBody, { stepName: 'TC_21 (min_score=100)' });
  });

  taggedTest(['regression'])('TC_22: filter.min_score outside 0-100 is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_FILTERS_DATA.minScoreAboveMax);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.min_score must be between 0 and 100');
  });

  taggedTest(['regression'])('TC_23: multiple filters combine with AND logic', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_FILTERS_DATA.combinedFilters);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_24: returns HTTP 200 with an empty result when no products match', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_FILTERS_DATA.noMatchKeyword);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
    expect(responseBody.data.products, 'should return no products').toEqual([]);
    expect(responseBody.data.count, 'count should be 0').toBe(0);
  });

  taggedTest(['regression'])('TC_25: keyword exceeding 500 characters is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_FILTERS_DATA.keywordTooLong);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'keyword must be at most 500 characters');
  });

  taggedTest(['regression'])('TC_26: filter.category_ids as a plain integer (not an array) is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_FILTERS_DATA.categoryIdsNotArray);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'Please provide valid category_ids format');
  });

  // --- AZP-24580 spec review (2026-10-28 sheet) additions below --- //

  taggedTest(['regression'])('TC_75: filter.seller_id as a quoted string ("1") is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_FILTERS_DATA.sellerIdString);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_75 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_76: filter.seller_id as a non-integer number (1.5) is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchText(request, USO_FILTERS_DATA.sellerIdNonInteger);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_76 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_77: filter.min_score=100.01 is rejected after rounding to 2 decimal places', async ({ request }) => {
    // Spec example (AZP-24580 sheet, searchtext row 94): rounding to 2 decimal
    // places happens BEFORE the 0..100 range check, so 100.01 still exceeds
    // the max and is rejected -- message confirmed from the spec's own
    // example scenario.
    const { response, responseBody } = await apiClient.searchText(request, USO_FILTERS_DATA.minScoreRoundingAboveMax);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.min_score must be between 0 and 100');
  });

  taggedTest(['regression'])('TC_78: a top-level min_score (outside filter) is ignored, not validated', async ({ request }) => {
    // Spec (AZP-24580 sheet, searchtext row 36): only filter.min_score is
    // read -- a top-level min_score is ignored outright, even one that would
    // be rejected if it were inside filter.
    const { response, responseBody } = await apiClient.searchText(request, USO_FILTERS_DATA.minScoreTopLevelIgnored);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_81: filter.category_ids containing a value above int64 max (9223372036854775807) is rejected', async ({ request }) => {
    // Sent as raw JSON text, not a JS object: JSON.stringify on a JS number
    // this large loses precision and would silently re-encode it as a
    // different value, which would not actually exercise the overflow check.
    const { response, responseBody } = await apiClient.searchTextRaw(request, USO_FILTERS_RAW_DATA.categoryIdsAboveMaxInt64);
    expect(response.status()).toBe(400);
    // Message confirmed 2026-10-29 (dev, via Fuji) -- same "filter.<field>
    // values must be <= 9223372036854775807" pattern as the product_type_ids/
    // product_group_ids overflow cases (TC_68/TC_72).
    assertions.expectValidationError(responseBody, 'filter.category_ids values must be <= 9223372036854775807', { stepName: 'TC_81' });
  });
});
