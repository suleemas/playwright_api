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

function expectFailure(result, expectedMessage, stepName) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), `${stepName}: HTTP status`).toBe(400);
  expect(result.body.code, `${stepName}: response code`).toBe(400);
  expect(result.body.status, `${stepName}: response status`).toBe('fail');
  if (expectedMessage instanceof RegExp) {
    expect(result.body.message, `${stepName}: response message`).toMatch(expectedMessage);
  } else {
    expect(result.body.message, `${stepName}: response message`).toBe(expectedMessage);
  }
}

function expectMissingCodes(products, stepName) {
  expect(products.length, `${stepName}: products should not be empty`).toBeGreaterThan(0);
  for (const [index, product] of products.entries()) {
    expect(product.product_code, `${stepName}: product ${index + 1} code`).toBe('');
  }
}

function expectMixedCodes(products, dummyProductIds, stepName) {
  expect(products.length, `${stepName}: products should not be empty`).toBeGreaterThan(0);
  for (const [index, product] of products.entries()) {
    const message = `${stepName}: product ${index + 1} (ID ${product.product_id})`;
    if (dummyProductIds.includes(product.product_id)) {
      expect(product.product_code, `${message} code`).toBe('');
    } else {
      expect(typeof product.product_code, `${message} code type`).toBe('string');
      expect(product.product_code, `${message} code`).not.toBe('');
    }
  }
}

function expectAllCodes(products, stepName) {
  expect(products.length, `${stepName}: products should not be empty`).toBeGreaterThan(0);
  for (const [index, product] of products.entries()) {
    expect(typeof product.product_id, `${stepName}: product ${index + 1} ID type`).toBe('number');
    expect(product.product_id, `${stepName}: product ${index + 1} ID`).not.toBe(-1);
    expect(typeof product.product_code, `${stepName}: product ${index + 1} code type`)
      .toBe('string');
  }
}

module.exports = {
  expectSuccess,
  expectFailure,
  expectMissingCodes,
  expectMixedCodes,
  expectAllCodes,
};
