// Assertions shared by every process_s3_file function's spec. Function-
// specific checks (job counters, what the imported promotions must look
// like) live in the <function>-assertions.js files next to this one.
const { expect } = require('../../../report/expect-report');

// The service's "unset" value for uint fields (reference_id, qty, ...) and
// the promotion_id a create/update_multiple_promotion job reports for an
// object it could NOT create/update.
const UNSET_UINT32 = 4294967295;

function isUint(value) {
  return Number.isInteger(value) && value >= 0;
}

// Status check through expect() (so it shows in the HTML report) with the
// real response body in the message -- a bare "200 !== 400" hides the reason.
function expectHttpStatus(response, responseBody, expectedStatus, stepName) {
  expect(
    response.status(),
    `${stepName}: HTTP status should be ${expectedStatus} | response: ${JSON.stringify(responseBody)}`,
  ).toBe(expectedStatus);
}

// Synchronous 400s from process_s3_file (request validation, and a few
// file problems create_multiple_promotion reports up front). Shape as DEV
// really returns it (and as every sheet's "Actual" column shows):
// { code: 400, status: "fail", message, err_code: "", errors: null }.
// The sheets' "Expected" column sometimes shows a different envelope
// (code "fail" + error_code 40000/41400 + data.data.msg) that DEV does not
// return -- the Actual column is followed.
function expectSimpleError(response, body, expectedMessage, stepName) {
  expectHttpStatus(response, body, 400, stepName);
  expect(body.code, `${stepName}: code`).toBe(400);
  expect(body.status, `${stepName}: status`).toBe('fail');
  expect(body.message, `${stepName}: message`).toBe(expectedMessage);
}

// Fields every process_s3_file / get_s3_job_status job response carries.
// jobCode omitted = only check that job_code is a non-empty string (the
// process_s3_file response is where it first appears).
function expectJobIdentity(body, { functionName, sellerId, filename, jobCode }, stepName) {
  expect(body.data, `${stepName}: data should be present`).toBeTruthy();
  expect(body.data.function_name, `${stepName}: data.function_name`).toBe(functionName);
  expect(body.data.seller_id, `${stepName}: data.seller_id`).toBe(sellerId);
  expect(body.data.filename, `${stepName}: data.filename`).toBe(filename);
  if (jobCode) {
    expect(body.data.job_code, `${stepName}: data.job_code`).toBe(jobCode);
  } else {
    expect(typeof body.data.job_code, `${stepName}: data.job_code should be a string`).toBe('string');
    expect(body.data.job_code.length, `${stepName}: data.job_code should not be empty`).toBeGreaterThan(0);
  }
  expect(typeof body.data.trace_id, `${stepName}: data.trace_id should be a string`).toBe('string');
  expect(body.data.trace_id.length, `${stepName}: data.trace_id should not be empty`).toBeGreaterThan(0);
}

// A finished job: SUCCESS -> HTTP 200 / code "success"; FAIL -> HTTP 400 /
// code "fail". (No top-level error_code on DEV, although some sheets'
// Expected column shows error_code 42100.)
function expectJobFinished(response, body, { status, functionName, sellerId, filename, jobCode }, stepName) {
  const ok = status === 'SUCCESS';
  expectHttpStatus(response, body, ok ? 200 : 400, stepName);
  expect(body.code, `${stepName}: code`).toBe(ok ? 'success' : 'fail');
  expectJobIdentity(body, { functionName, sellerId, filename, jobCode }, stepName);
  expect(body.data.status, `${stepName}: data.status`).toBe(status);
}

// data.remark is a plain string; for "file not found" it holds JSON
// ('{"msg": "File not found on S3"}'), so .msg is read from a JSON string
// (or an object, just in case). remarkSpec:
//   { equals: '<text>' } -> remark must be exactly this string
//   { msg: '<text>' }    -> remark's msg must be this
//   null / undefined     -> not checked
function remarkMsg(remark) {
  if (remark && typeof remark === 'object') return remark.msg;
  if (typeof remark === 'string' && remark.trim().startsWith('{')) {
    try {
      return JSON.parse(remark).msg;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function expectRemark(body, remarkSpec, stepName) {
  if (!remarkSpec) return;
  if ('equals' in remarkSpec) {
    expect(body.data.remark, `${stepName}: data.remark`).toEqual(remarkSpec.equals);
  } else {
    expect(remarkMsg(body.data.remark), `${stepName}: data.remark msg (raw: ${JSON.stringify(body.data.remark)})`)
      .toBe(remarkSpec.msg);
  }
}

// get_promos that must find at least one promotion. `match` is the
// filter's key/value (e.g. { reference_id: 10102944 }); every promotion
// returned must carry it and belong to sellerId. Returns the promotion_ids.
function expectPromotionsFound(response, body, { sellerId, match, hint = '' }, stepName) {
  expectHttpStatus(response, body, 200, stepName);
  expect(body.code, `${stepName}: code`).toBe('success');
  const promotions = (body.data && body.data.promotions) || [];
  const [key, value] = Object.entries(match)[0];
  expect(
    promotions.length,
    `${stepName}: ${key} ${value} should have at least one promotion${hint ? ` (${hint})` : ''}`,
  ).toBeGreaterThan(0);
  promotions.forEach((promo, index) => {
    const label = `${stepName}: promotions[${index}]`;
    expect(promo[key], `${label}.${key}`).toBe(value);
    expect(promo.seller_id, `${label}.seller_id`).toBe(sellerId);
    expect(isUint(promo.promotion_id), `${label}.promotion_id should be a uint`).toBe(true);
  });
  return promotions.map((promo) => promo.promotion_id);
}

// get_promos that must find nothing (something the import should NOT
// have created).
function expectNoPromotions(response, body, { what }, stepName) {
  expectHttpStatus(response, body, 200, stepName);
  expect(body.code, `${stepName}: code`).toBe('success');
  const promotions = (body.data && body.data.promotions) || [];
  expect(
    promotions.map((promo) => promo.promotion_id),
    `${stepName}: ${what} should have no promotion`,
  ).toEqual([]);
  expect(body.data.total_promotions, `${stepName}: data.total_promotions`).toBe(0);
}

// v2/get_promo_detail must return exactly the requested promotions, all
// for sellerId. Returns the `promotion` objects for function-specific checks.
function expectPromoDetailsReturned(response, body, { sellerId, promotionIds }, stepName) {
  expectHttpStatus(response, body, 200, stepName);
  expect(body.code, `${stepName}: code`).toBe('success');
  const promos = ((body.data && body.data.promotions) || []).map((entry) => entry.promotion || {});
  expect(
    promos.map((promo) => promo.promotion_id).sort((a, b) => a - b),
    `${stepName}: should return every requested promotion_id`,
  ).toEqual([...promotionIds].sort((a, b) => a - b));
  promos.forEach((promo) => {
    expect(promo.seller_id, `${stepName}: promotion_id ${promo.promotion_id}: seller_id`).toBe(sellerId);
  });
  return promos;
}

module.exports = {
  UNSET_UINT32,
  isUint,
  expectHttpStatus,
  expectSimpleError,
  expectJobIdentity,
  expectJobFinished,
  expectRemark,
  expectPromotionsFound,
  expectNoPromotions,
  expectPromoDetailsReturned,
};
