// Test cases for Jira AZP-14773 -- POST /promotion/process_s3_file with
// function "create_multiple_promotion" (Golang), transcribed from the QA
// sheet PhoenixPromotion_process_s3_file_and_get_s3_job_status_and_webhook,
// tab "create_multiple_promotion".
//
// Expected values follow the sheet's ACTUAL column (real DEV runs) where it
// differs from its Expected column:
//   - TC_03/TC_04 come back synchronously from process_s3_file as
//     { code: 400, status: "fail", message } (Expected shows code "fail" +
//     error_code 40000/41400/41300 + data.data.msg), and TC_03's message is
//     "Error Reading from S3" (Expected: "... From S3").
//   - failed jobs have no top-level error_code (Expected: 42100).
//   - TC_07's file is ..._all_not_valid.json (Expected body shows
//     ..._not_valid.json).
//
// Every promotion a run creates is deactivated afterwards (update_promo
// is_active false, commons/promotion/process-s3-file/cleanup.js) -- not in
// the sheet, added so repeated runs don't pile up active promotions.
//
// Not automated (manual checks in the sheet, Automated = False): step
// "webhook payload" and "Check log grafana".
//
// `filename` may be { dev: ..., uat: ... } (resolveForEnv).

const { SELLER } = require('./common');

const FUNCTION_NAME = 'create_multiple_promotion';

// Synchronous 400s from process_s3_file.
const VALIDATION_CASES = [
  {
    id: 'TC_01',
    title: 'Validate Body: data.filename -- file type is not json (.csv)',
    sellerId: SELLER.GOFRESH,
    body: { function: FUNCTION_NAME, data: { filename: 'test/create_multiple_ver_short.csv', event_name: 'test_event' } },
    expectedMsg: 'Invalid file type',
  },
  {
    id: 'TC_02',
    title: 'Validate Body: data.event_name -- incorrect type',
    sellerId: SELLER.GOFRESH,
    body: { function: FUNCTION_NAME, data: { filename: 'test/create_multiple_ver_short.json', event_name: 1234 } },
    expectedMsg: 'Unable to parse request body',
  },
  {
    id: 'TC_03',
    title: 'file not found on S3',
    sellerId: SELLER.HYPER,
    body: { function: FUNCTION_NAME, data: { filename: 'test/create_multiple_promotion_test.json' } },
    expectedMsg: 'Error Reading from S3',
  },
  {
    // The sheet lists two steps for TC_04 ("no data at all" and "has data
    // but no promotions field") with the SAME filename, so it is one request.
    id: 'TC_04',
    title: 'file has no data / no promotions array',
    sellerId: SELLER.GOFRESH,
    body: { function: FUNCTION_NAME, data: { filename: 'test/create_multiple_promotion_no_data.json' } },
    expectedMsg: 'Promotions key is not an array',
  },
];

// Real imports. eventName: data.event_name sent ('' = not sent; the job
// then echoes "").
const IMPORT_CASES = [
  {
    id: 'TC_05',
    title: 'all data valid -- gofresh (seller 92)',
    sellerId: SELLER.GOFRESH,
    filename: 'test/create_multiple_promotion_gofresh.json',
    eventName: 'test_event_gofresh',
    outcome: 'ALL_SUCCESS',
  },
  {
    id: 'TC_05',
    title: 'all data valid -- hyper (seller 93)',
    sellerId: SELLER.HYPER,
    filename: 'test/create_multiple_promotion_hyper.json',
    eventName: 'test_event_hyper',
    outcome: 'ALL_SUCCESS',
  },
  {
    id: 'TC_06',
    title: 'some data not valid (seller 93)',
    sellerId: SELLER.HYPER,
    filename: 'test/create_multiple_promotion_some_data_invalid.json',
    eventName: '',
    outcome: 'PARTIAL',
  },
  {
    id: 'TC_07',
    title: 'all data not valid (seller 92)',
    sellerId: SELLER.GOFRESH,
    filename: 'test/create_multiple_promotion_all_not_valid.json',
    eventName: '',
    outcome: 'ALL_FAIL',
  },
];

module.exports = {
  FUNCTION_NAME,
  VALIDATION_CASES,
  IMPORT_CASES,
};
