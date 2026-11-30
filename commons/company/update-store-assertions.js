const { expect, setAssertionEndpoint } = require('../../report/expect-report');

function expectSuccess(result, stepName) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), `${stepName}: HTTP status`).toBe(200);
  expect(result.body.code, `${stepName}: response code`).toBe(200);
  expect(result.body.status, `${stepName}: response status`).toBe('success');
}

function expectUpdateFailure(result, stepName, expectedMessage) {
  setAssertionEndpoint(result.response);
  expect(result.response.status(), `${stepName}: HTTP status`).toBe(400);
  expect(result.body.code, `${stepName}: response code`).toBe(400);
  expect(result.body.status, `${stepName}: response status`).toBe('fail');
  if (expectedMessage) {
    expect(result.body.message, `${stepName}: response message`).toBe(expectedMessage);
  }
}

module.exports = {
  expectSuccess,
  expectUpdateFailure,
};
