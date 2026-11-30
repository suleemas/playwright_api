const { expect, setAssertionEndpoint } = require('../../report/expect-report');

function expectPredataAccepted(result, stepName) {
  setAssertionEndpoint(result.response);
  expect(
    [200, 201],
    `${stepName}: update_product_property should return HTTP 200 or 201`,
  ).toContain(result.response.status());
}

function expectUpdateSuccess(result, stepName) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), `${stepName}: HTTP status`).toBe(200);
  expect(result.body.code, `${stepName}: response code`).toBe(200);
  expect(result.body.status, `${stepName}: response status`).toBe('success');
  expect(result.body.message, `${stepName}: response message`).toBe('');
  expect(result.body.data, `${stepName}: response data`).toBe('');
}

function expectGetSuccessEnvelope(result, stepName, checkMessage = true) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), `${stepName}: HTTP status`).toBe(200);
  expect(result.body.code, `${stepName}: response code`).toBe(200);
  expect(result.body.status, `${stepName}: response status`).toBe('success');
  if (checkMessage) {
    expect(result.body.message, `${stepName}: response message`).toBe('');
  }
}

function expectUpdatedProducts(result, expectedItems, stepName) {
  expectGetSuccessEnvelope(result, stepName);
  expect(result.body.data, `${stepName}: data should be an object`).toBeTruthy();

  const products = result.body.data.product_properties;
  expect(Array.isArray(products), `${stepName}: product_properties should be an array`).toBe(true);
  expect(products, `${stepName}: product_properties count`).toHaveLength(expectedItems.length);
  expectProductPropertiesMatch(result, expectedItems, stepName);
}

function expectInvalidProductIds(result, stepName) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), `${stepName}: HTTP status`).toBe(400);
  expect(result.body.code, `${stepName}: response code`).toBe(400);
  expect(result.body.status, `${stepName}: response status`).toBe('fail');
  const errorMessage = JSON.stringify(result.body);
  expect(errorMessage, `${stepName}: error should describe invalid product_ids`)
    .toContain('cannot unmarshal');
  expect(errorMessage, `${stepName}: error should identify product_ids`).toContain('product_ids');
  expect(result.body, `${stepName}: error code should be present`).toHaveProperty('err_code');
  expect(result.body, `${stepName}: errors should be present`).toHaveProperty('errors');
}

function expectProductPropertiesMatch(result, expectedItems, stepName) {
  const products = result.body.data.product_properties;

  expectedItems.forEach((expected) => {
    const actual = products.find((product) => product.product_id === expected.product_id);
    expect(actual, `${stepName}: product_id ${expected.product_id} should be returned`).toBeTruthy();

    Object.keys(expected).forEach((key) => {
      expect(actual[key], `${stepName}: product_id ${expected.product_id} ${key} value`)
        .toEqual(expected[key]);
      expect(typeof actual[key], `${stepName}: product_id ${expected.product_id} ${key} type`)
        .toBe(typeof expected[key]);
    });
  });
}

function expectTc01(result, expectedItems) {
  const step = 'TC_01: get_product_property';
  expectGetSuccessEnvelope(result, step);
  expect(result.body.data, `${step}: data should be an object`).toBeTruthy();

  const products = result.body.data.product_properties;
  expect(Array.isArray(products), `${step}: product_properties should be an array`).toBe(true);
  expect(products.length, `${step}: product_properties should not be empty`).toBeGreaterThan(0);
  expect(products, `${step}: exactly 3 products should be returned`).toHaveLength(3);
  expectProductPropertiesMatch(result, expectedItems, step);
}

function expectTc02(result) {
  const step = 'TC_02: get_product_property';
  expectGetSuccessEnvelope(result, step);
  expect(result.body.data, `${step}: data should be an object`).toBeTruthy();

  const products = result.body.data.product_properties;
  expect(Array.isArray(products), `${step}: product_properties should be an array`).toBe(true);
  expect(products.length, `${step}: product_properties should not be empty`).toBeGreaterThan(0);
  expect(products, `${step}: exactly 1 product should be returned`).toHaveLength(1);

  const product = products[0];
  expect(typeof product.product_id, `${step}: product_id should be a number`).toBe('number');
  expect(product, `${step}: product should contain product_id`).toHaveProperty('product_id');
  expect(Object.keys(product), `${step}: product should contain product_id only`).toHaveLength(1);
}

function expectTc03(result, expectedItems) {
  const step = 'TC_03: get_product_property';
  expectGetSuccessEnvelope(result, step);
  expect(result.body.data, `${step}: data should be an object`).toBeTruthy();
  expectProductPropertiesMatch(result, expectedItems, step);
}

function expectTc06(result) {
  const step = 'TC_06: get_product_property';
  expectGetSuccessEnvelope(result, step);
  expect(result.body.data, `${step}: data should be an object`).toBeTruthy();

  const products = result.body.data.product_properties;
  expect(Array.isArray(products), `${step}: product_properties should be an array`).toBe(true);
  expect(products, `${step}: product_properties should be empty`).toEqual([]);
  expect(products, `${step}: product_properties should contain 0 items`).toHaveLength(0);
}

function expectTc08(result) {
  const step = 'TC_08: get_product_property with invalid seller-id';
  expectGetSuccessEnvelope(result, step, false);

  const products = result.body.data?.product_properties;
  expect(Array.isArray(products), `${step}: product_properties should be an array`).toBe(true);
  expect(products, `${step}: product_properties should have 1 item`).toHaveLength(1);

  const product = products[0];
  expect(product, `${step}: product should be present`).toBeTruthy();
  expect(product, `${step}: product should contain product_id`).toHaveProperty('product_id');
  expect(Object.keys(product), `${step}: product should contain product_id only`).toHaveLength(1);
  products.forEach((item) => {
    expect(Object.keys(item), `${step}: no additional product fields should be returned`)
      .toEqual(['product_id']);
  });
}

function expectTc09(result, expectedItems) {
  const step = 'TC_09: get_product_property';
  expectGetSuccessEnvelope(result, step);
  expect(result.body.data, `${step}: data should be an object`).toBeTruthy();

  const products = result.body.data.product_properties;
  expect(Array.isArray(products), `${step}: product_properties should be an array`).toBe(true);
  expect(products, `${step}: duplicate case should return 2 items`).toHaveLength(2);
  expect(products[0].product_id, `${step}: duplicate product_id values should match`)
    .toBe(products[1].product_id);
  expectProductPropertiesMatch(result, expectedItems, step);
}

module.exports = {
  expectPredataAccepted,
  expectUpdateSuccess,
  expectUpdatedProducts,
  expectInvalidProductIds,
  expectTc01,
  expectTc02,
  expectTc03,
  expectTc06,
  expectTc08,
  expectTc09,
};
