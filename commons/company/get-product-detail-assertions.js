const { expect, setAssertionEndpoint } = require('../../report/expect-report');

function expectSuccess(result, stepName) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), `${stepName}: HTTP status`).toBe(200);
  expect(result.body.code, `${stepName}: response code`).toBe(200);
  expect(result.body.status, `${stepName}: response status`).toBe('success');
  expect([undefined, ''], `${stepName}: response message`).toContain(result.body.message);

  const item = result.body.data?.item;
  expect(item !== null && typeof item === 'object' && !Array.isArray(item),
    `${stepName}: data.item should be an object`).toBe(true);
  return item;
}

function expectProductCode(item, expectedCode, stepName) {
  expect(typeof item.product_code, `${stepName}: product_code type`).toBe('string');
  if (expectedCode === 'empty') {
    expect(item.product_code, `${stepName}: product_code`).toBe('');
  } else {
    expect(item.product_code, `${stepName}: product_code`).not.toBe('');
  }
}

function expectProductMatchesSnapshot(item, snapshot, stepName) {
  for (const field of [
    'price_base',
    'product_code',
    'price_sale',
    'qty',
    'qty_original',
    'slab_prices',
  ]) {
    expect(item[field], `${stepName}: ${field}`).toEqual(snapshot[field]);
  }

  expect(item.status, `${stepName}: status`).toEqual(snapshot.status);
}

module.exports = {
  expectSuccess,
  expectProductCode,
  expectProductMatchesSnapshot,
};
