const { expect } = require('../../../report/expect-report');
// General response checks shared across SSO APIs.
const {
  expectObjectHasFields,
  expectResponse,
  expectErrorResponse,
} = require('./shared-response-assertions');

// Register API and scenario-specific checks.
function expectRegisterSuccess(
  response,
  body,
  status = 201,
  stepName = 'Register',
  expectedBodyStatus = 'success',
  expectedMessage = 'Register successfully.',
) {
  expectResponse(
    response,
    body,
    status,
    expectedBodyStatus,
    expectedMessage,
    status,
    stepName,
  );
  expectObjectHasFields(body, [
    { key: 'code', type: 'number' },
    { key: 'status', type: 'string' },
    { key: 'message', type: 'string' },
    { key: 'data', type: 'null' },
  ], stepName);
}

function expectRegisterError(
  response,
  body,
  status,
  message,
  errCode,
  stepName = 'Register',
  expectedBodyStatus = 'fail',
) {
  expectErrorResponse(
    response,
    body,
    status,
    message,
    errCode,
    stepName,
    expectedBodyStatus,
  );
}

function expectRegisterValidationError(response, body, stepName = 'Register') {
  expectRegisterError(
    response,
    body,
    400,
    'Request validation failed',
    'validation_failed',
    stepName,
  );
}

module.exports = {
  expectRegisterSuccess,
  expectRegisterError,
  expectRegisterValidationError,
};
