const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-image/api-client');
const assertions = require('../../../commons/uso/search-image/assertions');
const { USO_FILTERS_DATA, USO_FILTERS_RAW_DATA } = require('../../../dataset/uso/search-image/filters');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

test.describe('USO Search Image API - Filters', () => {
  taggedTest(['regression'])('TC_14: filter.status=ACTIVE returns only active products', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_FILTERS_DATA.statusActive);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(item.status, 'every product should have status A when filter.status=ACTIVE').toBe('A');
      },
    });
  });

  taggedTest(['regression'])('TC_15: filter.status longer than 10 characters is rejected', async ({ request }) => {
    // Exact validation message is a placeholder in the source sheet
    // ("<validation error — filter.status max length is 10 characters>") —
    // confirm the real wording with dev and tighten this assertion.
    const { response, responseBody } = await apiClient.searchImage(request, USO_FILTERS_DATA.statusTooLong);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null);
  });

  taggedTest(['regression'])('TC_16: filter.seller_id with a valid value filters results to that seller', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_FILTERS_DATA.sellerIdValid);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(item.seller_id, 'every product should have seller_id=2').toBe(2);
      },
    });
  });

  taggedTest(['regression'])('TC_17: filter.seller_id below the minimum (0) is rejected', async ({ request }) => {
    // Exact validation message is a placeholder in the source sheet
    // ("<validation error — filter.seller_id must be >= 1>") — confirm the
    // real wording with dev and tighten this assertion.
    const { response, responseBody } = await apiClient.searchImage(request, USO_FILTERS_DATA.sellerIdBelowMin);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null);
  });

  taggedTest(['regression'])('TC_18: filter.seller_id above max uint64 is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_FILTERS_DATA.sellerIdAboveMaxUint64);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'Please provide a valid seller_id');
  });

  taggedTest(['regression'])('TC_19: filter.category_ids accepts an array of integers', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_FILTERS_DATA.categoryIdsValid);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(item.category_ids, 'every product should include category 2187').toContain(2187);
      },
    });
  });

  taggedTest(['regression'])('TC_20: filter.category_ids is rejected when not an array', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_FILTERS_DATA.categoryIdsNotArray);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'Please provide valid category_ids format');
  });

  taggedTest(['regression'])('TC_21: filter.category_ids containing a negative value is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_FILTERS_DATA.categoryIdsNegative);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.category_ids values must be >= 0');
  });

  taggedTest(['regression'])('TC_22: filter.category_ids array with more than 300 elements is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_FILTERS_DATA.categoryIdsTooMany);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.category_ids must have at most 300 items');
  });

  taggedTest(['regression'])('TC_23: filter.min_score boundary values 0 and 100 are both accepted', async ({ request }) => {
    const zero = await apiClient.searchImage(request, USO_FILTERS_DATA.minScoreZero);
    expect(zero.response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(zero.responseBody, { stepName: 'TC_23: min_score=0' });

    const hundred = await apiClient.searchImage(request, USO_FILTERS_DATA.minScoreHundred);
    expect(hundred.response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(hundred.responseBody, { stepName: 'TC_23: min_score=100' });
  });

  taggedTest(['regression'])('TC_24: filter.min_score outside 0-100 is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_FILTERS_DATA.minScoreAboveMax);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.min_score must be between 0 and 100');
  });

  taggedTest(['regression'])('TC_25: multiple filters combine with AND logic', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_FILTERS_DATA.combinedFilters);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(item.status, 'combined filter: status').toBe('A');
        expect(item.seller_id, 'combined filter: seller_id').toBe(2);
        expect(
          item.category_ids.some((id) => [2187, 2188].includes(id)),
          'combined filter: category_ids should intersect [2187, 2188]',
        ).toBe(true);
        expect(item.score, 'combined filter: min_score').toBeGreaterThanOrEqual(10);
      },
    });
  });

  taggedTest(['regression'])('TC_26: returns HTTP 200 with empty products when nothing matches (not an error)', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_FILTERS_DATA.noMatch);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_27: results are sorted descending by score', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_FILTERS_DATA.sortOrder);
    expect(response.status()).toBe(200);
    let lastScore = Infinity;
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 2,
      limit: 10,
      offset: 0,
      eachProduct: (item) => {
        expect(item.score, 'products should be sorted highest-to-lowest by score').toBeLessThanOrEqual(lastScore);
        lastScore = item.score;
      },
    });
  });

  // --- AZP-24580 spec review (2026-10-28 sheet) additions below --- //

  taggedTest(['regression'])('TC_85: filter.seller_id as a quoted string ("1") is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_FILTERS_DATA.sellerIdString);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_85 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_86: filter.seller_id as a non-integer number (1.5) is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_FILTERS_DATA.sellerIdNonInteger);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_86 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_87: filter.min_score=100.01 is rejected after rounding to 2 decimal places', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_FILTERS_DATA.minScoreRoundingAboveMax);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null, { stepName: 'TC_87 (message not yet confirmed with dev)' });
  });

  taggedTest(['regression'])('TC_88: a top-level min_score (outside filter) is ignored, not validated', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_FILTERS_DATA.minScoreTopLevelIgnored);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_91: filter.category_ids containing a value above int64 max (9223372036854775807) is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImageRaw(request, USO_FILTERS_RAW_DATA.categoryIdsAboveMaxInt64);
    expect(response.status()).toBe(400);
    // Message confirmed 2026-10-29 (dev, via Fuji) -- same "filter.<field>
    // values must be <= 9223372036854775807" pattern as the product_type_ids/
    // product_group_ids overflow cases (TC_78/TC_82).
    assertions.expectValidationError(responseBody, 'filter.category_ids values must be <= 9223372036854775807', { stepName: 'TC_91' });
  });
});
