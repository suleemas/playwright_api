const { test, expect } = require('@playwright/test');
const apiClient = require('../../../commons/uso/search-image/api-client');
const assertions = require('../../../commons/uso/search-image/assertions');
const { USO_BRAND_DATA, USO_BRAND_RAW_DATA } = require('../../../dataset/uso/search-image/brand');

const tag = process.env.tag;
const taggedTest = (tags) => {
  if (!tag) return test;
  return tags.includes(tag) ? test : test.skip;
};

test.describe('USO Search Image API - brand_ids', () => {
  taggedTest(['regression'])('TC_45: brand_ids=[] (empty array) is equivalent to no brand filter', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_BRAND_DATA.brandIdsEmpty);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_46: brand_ids=[39] (single value) filters correctly', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_BRAND_DATA.brandIdsSingle);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(item.brand_ids, 'every product should include brand 39').toContain(39);
      },
    });
  });

  taggedTest(['regression'])('TC_47: brand_ids=[0, 39] (multiple values) uses OR ($in) semantics', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_BRAND_DATA.brandIdsMultiple);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody, {
      minProducts: 1,
      eachProduct: (item) => {
        expect(
          item.brand_ids.some((id) => [0, 39].includes(id)),
          'every product should include brand 0 or 39',
        ).toBe(true);
      },
    });

    // Forced checks added 2026-10-31: 0 and 39 are both confirmed real
    // brand_ids values -- require that each one specifically shows up at
    // least once, not just that the combined OR filter returns *something*.
    //
    // UPDATE 2026-10-31 (per explicit instruction): switched the anchor
    // image for this test to MILK_GLASS_IMAGE_PATH, since VALID_IMAGE_PATH's
    // own neighborhood never ranked brand=39 within the top 1000 (the
    // server's hard max) once brand=0 (near-universal there) was also in
    // the OR pool. Whether Milk_glass.jpg's neighborhood actually does any
    // better has NOT been confirmed yet -- check the next real run. If it
    // still fails, this is the same real ranking limitation as before under
    // a different image; do not relax this check to make it pass without
    // confirming with dev first.
    const hasBrand0 = responseBody.data.products.some((item) => (item.brand_ids || []).includes(0));
    const hasBrand39 = responseBody.data.products.some((item) => (item.brand_ids || []).includes(39));
    expect(hasBrand0, 'at least one returned product must specifically have brand_ids containing 0').toBe(true);
    expect(hasBrand39, 'at least one returned product must specifically have brand_ids containing 39').toBe(true);
  });

  taggedTest(['regression'])('TC_48: brand_ids containing a negative value is rejected', async ({ request }) => {
    // Exact validation message is a placeholder in the source sheet
    // ("<validation error — all brand_ids values must be >= 0>") — confirm
    // the real wording with dev and tighten this assertion.
    const { response, responseBody } = await apiClient.searchImage(request, USO_BRAND_DATA.brandIdsNegative);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, null);
  });

  taggedTest(['regression'])('TC_49: brand_ids array with more than 300 elements is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_BRAND_DATA.brandIdsTooMany);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'filter.brand_ids must have at most 300 items');
  });

  taggedTest(['regression'])('TC_50: brand_ids with exactly 300 elements (upper boundary) is accepted', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImage(request, USO_BRAND_DATA.brandIdsMaxBoundary);
    expect(response.status()).toBe(200);
    assertions.expectSearchSuccessResponse(responseBody);
  });

  taggedTest(['regression'])('TC_51: brand_ids is rejected when not an array', async ({ request }) => {
    // Sheet's message ("brand_ids must be array") was a placeholder — real API
    // uses the same "Please provide valid X format" pattern as category_ids.
    const { response, responseBody } = await apiClient.searchImage(request, USO_BRAND_DATA.brandIdsNotArray);
    expect(response.status()).toBe(400);
    assertions.expectValidationError(responseBody, 'Please provide valid brand_ids format');
  });

  // --- AZP-24580 spec review (2026-10-28 sheet) additions below --- //

  taggedTest(['regression'])('TC_92: filter.brand_ids containing a value above int64 max (9223372036854775807) is rejected', async ({ request }) => {
    const { response, responseBody } = await apiClient.searchImageRaw(request, USO_BRAND_RAW_DATA.brandIdsAboveMaxInt64);
    expect(response.status()).toBe(400);
    // Message confirmed 2026-10-29 (dev, via Fuji).
    assertions.expectValidationError(responseBody, 'filter.brand_ids values must be <= 9223372036854775807', { stepName: 'TC_92' });
  });
});
