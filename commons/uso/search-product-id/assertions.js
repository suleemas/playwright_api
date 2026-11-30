const { expect } = require('@playwright/test');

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

function expectProductShape(item, stepName) {
  expectObjectHasFields(
    item,
    [
      { key: 'product_id', type: 'number' },
      { key: 'seller_id', type: 'number' },
      { key: 'status', type: 'string' },
      { key: 'category_ids', type: 'array' },
      { key: 'score', type: 'number' },
      { key: 'brand_ids', type: 'array', optional: true },
      { key: 'is_main_product', type: 'boolean', optional: true },
      // AZP-20599-followup (product_type/product_group filters): these two
      // keys are only present on products that were backfilled with
      // product_type_id / product_group_ids metadata -- optional, and
      // omitted entirely (not 0 / []) otherwise. See product-type-group.js.
      { key: 'product_type_id', type: 'number', optional: true },
      { key: 'product_group_ids', type: 'array', optional: true },
    ],
    stepName,
  );
}

// Same dynamic invariant used for search_text/search_image (verified against
// every recorded example in the AZP-20972 / AZP-21747 sheets, and against the
// searchproduct_id_ying sheet's recorded examples for this endpoint):
// data.products.length always equals Math.min(data.count, effective limit),
// regardless of offset. Asserted dynamically instead of hardcoding an exact
// total/product_id, since which products come back depends on the real
// vector DB / catalog content behind whichever product_id is used.
// FIELD RENAME confirmed 2026-10-30 (dev, via Fuji): the response
// envelope's match-count field was renamed from `total` to `count` --
// updated throughout this file and the corresponding *-total.spec.js /
// filters.spec.js files across all 3 search suites.
function expectSearchSuccessResponse(body, options = {}) {
  const {
    stepName = 'Search product_id: success response',
    limit,
    offset,
    message = 'Data retrived from vector db',
    eachProduct,
    minProducts,
  } = options;

  expectObjectHasFields(
    body,
    [
      { key: 'status', type: 'string' },
      { key: 'message', type: 'string' },
      { key: 'data', type: 'object' },
    ],
    stepName,
  );

  expect(body.status, `${stepName}: status should be success`).toBe('success');
  expect(body.message, `${stepName}: message is not the expected value`).toBe(message);

  expectObjectHasFields(
    body.data,
    [
      { key: 'limit', type: 'number' },
      { key: 'offset', type: 'number' },
      { key: 'count', type: 'number' },
      { key: 'products', type: 'array' },
    ],
    `${stepName}: data`,
  );

  if (limit !== undefined) {
    expect(body.data.limit, `${stepName}: data.limit should echo the requested limit`).toBe(limit);
  }
  if (offset !== undefined) {
    expect(body.data.offset, `${stepName}: data.offset should echo the requested offset`).toBe(offset);
  }

  const effectiveLimit = limit !== undefined ? limit : body.data.limit;
  const expectedLength = Math.min(body.data.count, effectiveLimit);
  expect(
    body.data.products.length,
    `${stepName}: products.length should equal min(count, limit)`,
  ).toBe(expectedLength);

  // Confirmed 2026-10-30 (real run, via Fuji): several "Success" cases that
  // assert something about EVERY returned product (via eachProduct) turned
  // out to be matching 0 products against the live catalog -- eachProduct
  // then runs 0 times and the test passes without ever actually checking
  // anything, silently lying about having verified the filter works. Pass
  // minProducts to turn that into a real, visible failure instead of a
  // vacuous pass.
  if (minProducts !== undefined) {
    expect(
      body.data.products.length,
      `${stepName}: expected at least ${minProducts} matching product(s) to actually exercise this check, got ${body.data.products.length} -- check whether the catalog/test keyword still has a product satisfying this filter`,
    ).toBeGreaterThanOrEqual(minProducts);
  }

  body.data.products.forEach((item, index) => {
    expectProductShape(item, `${stepName}: data.products[${index}]`);
    if (eachProduct) {
      eachProduct(item, index);
    }
  });
}

// expectedMessage may be omitted (undefined/null) for the handful of test
// cases where the exact validation wording has not yet been separately
// confirmed on dev for the product_id endpoint (it is carried over from the
// equivalent search_text/search_image regression tests as the best-known
// value) -- in that case we only check that a non-empty message came back,
// and the test/comment notes that the exact wording still needs confirming.
function expectValidationError(body, expectedMessage, options = {}) {
  const { stepName = 'Search product_id: validation error', limit, offset } = options;

  expectObjectHasFields(
    body,
    [
      { key: 'status', type: 'string' },
      { key: 'message', type: 'string' },
      { key: 'data', type: 'object' },
    ],
    stepName,
  );

  expect(body.status, `${stepName}: status should be failed`).toBe('failed');
  if (expectedMessage) {
    expect(body.message, `${stepName}: message is not the expected value`).toBe(expectedMessage);
  } else {
    expect(body.message, `${stepName}: message should be a non-empty string`).toBeTruthy();
  }

  expectObjectHasFields(
    body.data,
    [
      { key: 'limit', type: 'number' },
      { key: 'offset', type: 'number' },
      { key: 'count', type: 'number' },
      { key: 'products', type: 'array' },
    ],
    `${stepName}: data`,
  );

  if (limit !== undefined) {
    expect(body.data.limit, `${stepName}: data.limit should echo the requested limit`).toBe(limit);
  }
  if (offset !== undefined) {
    expect(body.data.offset, `${stepName}: data.offset should echo the requested offset`).toBe(offset);
  }
  expect(body.data.count, `${stepName}: count should be 0`).toBe(0);
  expect(body.data.products, `${stepName}: products should be empty`).toEqual([]);
}

const assertions = {
  expectSearchSuccessResponse,
  expectValidationError,
};

module.exports = assertions;
