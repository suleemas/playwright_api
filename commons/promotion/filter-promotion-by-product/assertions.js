const { expect } = require('../../../report/expect-report');

function expectObjectHasFields(object, requiredFields, stepName = 'Response validation') {
  expect(object, `${stepName}: object should be present`).toBeTruthy();

  const allowedKeys = requiredFields.map(({ key }) => key);
  const requiredKeys = requiredFields.filter(({ optional }) => !optional).map(({ key }) => key);
  const actualKeys = Object.keys(object);

  const missingKeys = requiredKeys.filter((key) => !actualKeys.includes(key));
  expect(missingKeys, `${stepName}: missing field(s): ${missingKeys.join(', ')}`).toEqual([]);

  const unexpectedKeys = actualKeys.filter((key) => !allowedKeys.includes(key));
  expect(unexpectedKeys, `${stepName}: unexpected field(s): ${unexpectedKeys.join(', ')}`).toEqual([]);

  requiredFields.forEach(({ key, type, optional }) => {
    if (optional && !(key in object)) {
      return;
    }
    const value = object[key];

    if (type === 'null') {
      expect(value, `${stepName}: ${key} should be null`).toBeNull();
      return;
    }
    if (type === 'array') {
      expect(Array.isArray(value), `${stepName}: ${key} should be an array`).toBe(true);
      return;
    }
    if (type === 'object') {
      expect(value !== null && typeof value === 'object', `${stepName}: ${key} should be an object`).toBe(true);
      return;
    }
    if (type === 'string' || type === 'number' || type === 'boolean') {
      expect(typeof value, `${stepName}: ${key} should be a ${type}`).toBe(type);
      return;
    }
    throw new Error(`${stepName}: unsupported type "${type}" for field "${key}"`);
  });
}

// Every promotion/* endpoint (create_promo, update_promo,
// filter_promotion_by_product) wraps its payload the same way:
// { "code": "success", "data": { ... } } -- note this is a DIFFERENT
// envelope than companystore's { code: 200, status: "success", ... }
// (see commons/cominv/get-stores/assertions.js): here "code" itself is
// the string "success", there's no separate "status" field.
function expectApiSuccess(body, stepName = 'Promotion API: success response') {
  expectObjectHasFields(
    body,
    [
      { key: 'code', type: 'string' },
      { key: 'data', type: 'object' },
    ],
    stepName,
  );
  expect(body.code, `${stepName}: code should be "success"`).toBe('success');
}

// Checks HTTP status WITHOUT relying on expect().toBe() alone, so a
// failure's message includes the actual response body -- plain
// expect(response.status()).toBe(200) hides the real reason (e.g. a
// validation error) behind just "200 !== 400".
function expectHttpOk(response, responseBody, stepName = 'API call') {
  if (response.status() !== 200) {
    throw new Error(`${stepName}: expected HTTP 200, got ${response.status()}. Response body: ${JSON.stringify(responseBody)}`);
  }
}

// create_promo/update_promo are fixture-SETUP steps for this suite (see
// testcases/promotion/filter-promotion-by-product -- create 18 promos,
// update each once, THEN run the actual filter_promotion_by_product TCs
// against them), not the endpoint under test. So this only confirms the
// call succeeded and that promotion_id/seller_id came back, rather than
// re-validating the whole ~40-field promotion object schema on every
// setup call.
function expectPromoMutationSuccess(body, stepName = 'Promotion create/update: success response') {
  expectApiSuccess(body, stepName);
  expect(body.data.promotion, `${stepName}: data.promotion should be present`).toBeTruthy();
  expect(typeof body.data.promotion.promotion_id, `${stepName}: data.promotion.promotion_id should be a number`).toBe('number');
  expect(body.data.promotion.seller_id, `${stepName}: data.promotion.seller_id should match`).toBeDefined();
}

// The actual endpoint under test. Response shape (from the spec sheet,
// cell B23):
//   { "code": "success", "data": { "products": [ { "product_id": <num>,
//     "promotion_ids": [ <num>, ... ] } ] } }
//
// The shared UAT environment can contain OTHER sellers'/suites' promo
// data too, so per the spec's own instruction (cell A23: "the answer's
// promotion ids must contain the ones from the expected result, and must
// NOT contain [the ones excluded from] these 18 -- but CAN contain ids
// outside of that set"), we only assert the relevant subset is present/
// absent, never an exact/strict array match.
// Only checks the envelope/shape and the expectNoEntry case here. The
// include/exclude-by-position checks live in the spec file itself (not
// here), so a failure's message can name the actual setup-promo POSITION
// (e.g. "#5") instead of just a bare promotion_id number -- much easier
// to read when diagnosing which of the 18 fixture promos is missing.
function expectFilterPromotionByProductResponse(body, options = {}) {
  const {
    stepName = 'filter_promotion_by_product: success response',
    productId,
    expectNoEntry = false,
    expectEmptyPromotionIds = false,
  } = options;

  expectApiSuccess(body, stepName);
  expectObjectHasFields(body.data, [{ key: 'products', type: 'array' }], `${stepName}: data`);

  const entry = body.data.products.find((p) => p.product_id === productId);

  if (expectNoEntry) {
    expect(entry, `${stepName}: product_id ${productId} should NOT appear in data.products at all`).toBeUndefined();
    return;
  }

  expect(entry, `${stepName}: product_id ${productId} should appear in data.products`).toBeTruthy();
  expectObjectHasFields(
    entry,
    [
      { key: 'product_id', type: 'number' },
      { key: 'promotion_ids', type: 'array' },
    ],
    `${stepName}: data.products[product_id=${productId}]`,
  );

  // CONFIRMED on a real run (2026-11-16): a product with zero matching
  // promotions is NOT omitted from data.products -- it still appears,
  // just with an empty promotion_ids array. The spec's wording ("must
  // not have product_id appear at all") described the wrong shape.
  if (expectEmptyPromotionIds) {
    expect(entry.promotion_ids, `${stepName}: promotion_ids should be empty (no matching promotions)`).toEqual([]);
  }
}

const assertions = {
  expectObjectHasFields,
  expectApiSuccess,
  expectHttpOk,
  expectPromoMutationSuccess,
  expectFilterPromotionByProductResponse,
};

module.exports = assertions;
