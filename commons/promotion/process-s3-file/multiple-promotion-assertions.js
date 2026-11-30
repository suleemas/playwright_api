// create_multiple_promotion / update_multiple_promotion (AZP-14773). Both
// read a JSON file of promotions and report one data[] entry per promotion:
// { promotion_id, coupon_id }, with promotion_id 4294967295 (UNSET_UINT32)
// for an object that could not be created/updated. Counter names differ --
// taken from the sheets' real DEV responses (Actual column):
//   create: total_import / total_success / total_failed
//   update: total_update / total_success_update / total_failed_update
// (update's Expected column says total_import/... but DEV returns the
// total_*_update names).
const { expect } = require('../../../report/expect-report');
const { UNSET_UINT32, expectJobIdentity, expectJobFinished } = require('./assertions');

const COUNTERS = {
  create_multiple_promotion: { total: 'total_import', success: 'total_success', failed: 'total_failed' },
  update_multiple_promotion: { total: 'total_update', success: 'total_success_update', failed: 'total_failed_update' },
};

function countersFor(functionName) {
  const counters = COUNTERS[functionName];
  if (!counters) throw new Error(`no counter names known for "${functionName}"`);
  return counters;
}

// eventName: what was sent in data.event_name; '' when not sent (the job
// echoes "" then -- sheet create TC_06 / update TC_02 actual responses).
function expectMultipleQueued(body, { functionName, sellerId, filename, eventName = '' }, stepName) {
  const c = countersFor(functionName);
  expect(body.code, `${stepName}: code`).toBe('success');
  expectJobIdentity(body, { functionName, sellerId, filename }, stepName);
  expect(body.data.status, `${stepName}: data.status`).toBe('IN QUEUE');
  expect(body.data[c.success], `${stepName}: data.${c.success}`).toBe(0);
  expect(body.data[c.failed], `${stepName}: data.${c.failed}`).toBe(0);
  expect(body.data.event_name, `${stepName}: data.event_name`).toBe(eventName);
  expect(body.data.data, `${stepName}: data.data`).toEqual([]);
}

//   ALL_SUCCESS: SUCCESS, every object done
//   PARTIAL:     FAIL, some done, some not
//   ALL_FAIL:    FAIL, nothing done
// Counters must agree with data[] (one entry per object; UNSET_UINT32 =
// not done). Returns the promotion_ids that WERE created/updated.
function expectMultipleOutcome(response, body, { functionName, sellerId, filename, jobCode, outcome, eventName = '' }, stepName) {
  const c = countersFor(functionName);
  const status = outcome === 'ALL_SUCCESS' ? 'SUCCESS' : 'FAIL';
  expectJobFinished(response, body, { status, functionName, sellerId, filename, jobCode }, stepName);
  expect(body.data.event_name, `${stepName}: data.event_name`).toBe(eventName);

  const entries = body.data.data || [];
  const doneIds = entries.map((e) => e.promotion_id).filter((id) => id !== UNSET_UINT32);
  const notDone = entries.length - doneIds.length;
  const total = body.data[c.total];
  const success = body.data[c.success];
  const failed = body.data[c.failed];

  expect(total, `${stepName}: data.${c.total} should be > 0`).toBeGreaterThan(0);
  expect(entries.length, `${stepName}: data.data should have one entry per promotion (${c.total})`).toBe(total);
  expect(success, `${stepName}: data.${c.success} should equal entries with a real promotion_id`).toBe(doneIds.length);
  expect(failed, `${stepName}: data.${c.failed} should equal entries with promotion_id ${UNSET_UINT32}`).toBe(notDone);

  if (outcome === 'ALL_SUCCESS') {
    expect(failed, `${stepName}: data.${c.failed}`).toBe(0);
  } else if (outcome === 'PARTIAL') {
    expect(success, `${stepName}: data.${c.success} should be > 0`).toBeGreaterThan(0);
    expect(failed, `${stepName}: data.${c.failed} should be > 0`).toBeGreaterThan(0);
  } else if (outcome === 'ALL_FAIL') {
    expect(success, `${stepName}: data.${c.success}`).toBe(0);
  } else {
    throw new Error(`${stepName}: unknown outcome "${outcome}"`);
  }
  return doneIds;
}

module.exports = {
  expectMultipleQueued,
  expectMultipleOutcome,
};
