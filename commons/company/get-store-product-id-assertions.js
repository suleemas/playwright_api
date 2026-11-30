const { expect, setAssertionEndpoint } = require('../../report/expect-report');

function expectSuccess(result, stepName) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), `${stepName}: HTTP status`).toBe(200);
  expect(result.body.code, `${stepName}: response code`).toBe(200);
  expect(result.body.status, `${stepName}: response status`).toBe('success');
  expect(result.body.message, `${stepName}: response message`).toBe('');

  const products = result.body.data?.products;
  expect(Array.isArray(products), `${stepName}: products should be an array`).toBe(true);
  return products;
}

function expectInvalidSeller(result) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), 'invalid seller: HTTP status').toBe(400);
  expect(result.body.code, 'invalid seller: response code').toBe(400);
  expect(result.body.status, 'invalid seller: response status').toBe('fail');
  expect(result.body.message, 'invalid seller: response message')
    .toMatch(/^seller_id:\s\d+\snot\sfound$/);
}

function expectAllMissing(products, stepName) {
  expect(products.length, `${stepName}: products should not be empty`).toBeGreaterThan(0);
  for (const [index, product] of products.entries()) {
    expect(product.product_id, `${stepName}: product ${index + 1} ID`).toBe(-1);
  }
}

function expectProductsNotEmpty(products, stepName) {
  expect(products.length, `${stepName}: products should not be empty`).toBeGreaterThan(0);
}

module.exports = {
  expectSuccess,
  expectInvalidSeller,
  expectAllMissing,
  expectProductsNotEmpty,
};
