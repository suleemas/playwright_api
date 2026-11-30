// Test cases for Jira AZP-14773 -- POST /promotion/process_s3_file with
// function "import_lotuss_promotion" (Golang), transcribed from the QA sheet
// PhoenixPromotion_process_s3_file_and_get_s3_job_status_and_webhook, tab
// "import_lotuss_promotion".
//
// Expected values follow the sheet's ACTUAL column (real DEV runs) where it
// differs from its Expected column -- same finding as
// import_lotuss_promotion_tier: DEV returns no top-level error_code (the
// Expected column shows error_code 42100) and some filenames differ (TC_09:
// Expected "test/import_lotuss_promotion_02.csv", Actual
// "test/promotions20260209194005_some_success_gofresh.csv").
//
// Not automated (manual checks in the sheet, Automated = False): step
// "webhook payload" (product-adapter-api calls / Google Chat alert) and
// "Check log grafana" (Promotion.batch.committed).
//
// `filename` / `referenceIds` may be { dev: ..., uat: ... } (resolveForEnv).

const { SELLER } = require('./common');

const FUNCTION_NAME = 'import_lotuss_promotion';
const VALID_FILE = 'test/AZP-9805/import_lotuss_promotion_02.csv';

// --- Validation (synchronous 400 from process_s3_file) -----------------
// sellerId null = Seller-Id header not sent; '' = sent empty.
// body undefined = no request body at all.
const VALIDATION_CASES = [
  {
    id: 'TC_01',
    title: 'Validate Header: Seller-Id -- not sent',
    sellerId: null,
    body: { function: FUNCTION_NAME, data: { filename: VALID_FILE } },
    expectedMsg: 'Invalid Seller-Id',
  },
  {
    id: 'TC_01',
    title: 'Validate Header: Seller-Id -- empty value',
    sellerId: '',
    body: { function: FUNCTION_NAME, data: { filename: VALID_FILE } },
    expectedMsg: 'Invalid Seller-Id',
  },
  {
    id: 'TC_02',
    title: 'Validate Body: function -- missing field',
    sellerId: SELLER.GOFRESH,
    body: { data: { filename: VALID_FILE } },
    expectedMsg: 'Invalid Request Body',
  },
  {
    id: 'TC_02',
    title: 'Validate Body: function -- empty value',
    sellerId: SELLER.GOFRESH,
    body: { function: '', data: { filename: VALID_FILE } },
    expectedMsg: 'Invalid Request Body',
  },
  {
    id: 'TC_02',
    title: 'Validate Body: function -- incorrect type',
    sellerId: SELLER.GOFRESH,
    body: { function: 1234, data: { filename: VALID_FILE } },
    expectedMsg: 'Unable to parse request body',
  },
  {
    id: 'TC_02',
    title: 'Validate Body: function -- incorrect function',
    sellerId: SELLER.GOFRESH,
    body: { function: 'import_process_s3_lotuss_promotion', data: { filename: VALID_FILE } },
    expectedMsg: 'Invalid Function',
  },
  {
    id: 'TC_03',
    title: 'Validate Body: data.filename -- missing field',
    sellerId: SELLER.GOFRESH,
    body: { function: FUNCTION_NAME, data: {} },
    expectedMsg: 'Invalid Request Body',
  },
  {
    id: 'TC_03',
    title: 'Validate Body: data.filename -- empty value',
    sellerId: SELLER.GOFRESH,
    body: { function: FUNCTION_NAME, data: { filename: '' } },
    expectedMsg: 'Invalid Request Body',
  },
  {
    id: 'TC_03',
    title: 'Validate Body: data.filename -- incorrect type',
    sellerId: SELLER.GOFRESH,
    body: { function: FUNCTION_NAME, data: { filename: 1234 } },
    expectedMsg: 'Unable to parse request body',
  },
  {
    id: 'TC_03',
    title: 'Validate Body: data.filename -- incorrect file type (.json)',
    sellerId: SELLER.GOFRESH,
    body: { function: FUNCTION_NAME, data: { filename: 'test/import_lotuss_promotion_test.json' } },
    expectedMsg: 'Invalid file type',
  },
  {
    id: 'TC_04',
    title: 'Validate Body: not json (no body)',
    sellerId: SELLER.GOFRESH,
    body: undefined,
    expectedMsg: 'Unable to parse request body',
  },
];

// --- File-level problems (job accepted, then fails/empties as a whole) --
// expectedJob.status: final job status. remark: { equals } | { msg } | null.
// checkCounters false = the sheet leaves the counters unspecified ("xx").
const FILE_LEVEL_CASES = [
  {
    id: 'TC_05',
    title: 'process success but file not found on S3',
    sellerId: SELLER.GOFRESH,
    filename: 'test/import_lotuss_promotion_test.csv',
    expectedJob: { status: 'FAIL', remark: { msg: 'File not found on S3' }, checkCounters: true },
  },
  {
    id: 'TC_06',
    title: 'process success but file has header only (no data)',
    sellerId: SELLER.GOFRESH,
    filename: 'test/promotions20260209194005_all_success_test_empty.csv',
    expectedJob: { status: 'SUCCESS', remark: { equals: '' }, checkCounters: true },
  },
  {
    id: 'TC_07',
    title: 'column not valid -- missing required columns',
    sellerId: SELLER.GOFRESH,
    filename: 'test/promotions20260209194005_column_miss_required.csv',
    expectedJob: { status: 'FAIL', remark: { equals: '' }, checkCounters: false },
  },
  {
    id: 'TC_07',
    title: 'column not valid -- duplicated columns',
    sellerId: SELLER.GOFRESH,
    filename: 'test/promotions20260209194005_column_dup.csv',
    expectedJob: { status: 'FAIL', remark: { equals: '' }, checkCounters: false },
  },
  {
    id: 'TC_07',
    title: 'column not valid -- no header columns',
    sellerId: SELLER.GOFRESH,
    filename: 'test/promotions20260209194005_not_column.csv',
    expectedJob: { status: 'FAIL', remark: { equals: '' }, checkCounters: false },
  },
];

// --- Real imports (TC_08-10) --------------------------------------------
// The job response never lists which rows SUCCEEDED, so the promotions to
// look up (get_promos filter reference_id = the CSV's rms_id, then
// v2/get_promo_detail) are listed in referenceIds -- seeded with the
// reference_ids the sheet's real DEV run shows for each file. Add the rest
// of each file's valid rms_ids here for fuller coverage.
//
// TC_10 (all rows invalid): the sheet only says get_promos must "not show"
// the imported promotions. The job's failed_rms_id can NOT be used for that
// automatically: the real DEV run's list (10102944, 10102995, ...) contains
// rms_ids that the all-valid / some-valid files of TC_08/TC_09 DO create,
// so those promotions legitimately exist. absentReferenceIds lists
// rms_ids that must have no promotion; empty = step skipped (noted in the
// report).
const IMPORT_CASES = [
  {
    id: 'TC_08',
    title: 'all data valid -- gofresh (seller 92)',
    sellerId: SELLER.GOFRESH,
    filename: 'test/promotions20260209194005_all_success_gofresh.csv',
    outcome: 'ALL_SUCCESS',
    referenceIds: [10102944],
  },
  {
    id: 'TC_08',
    title: 'all data valid -- hyper (seller 93)',
    sellerId: SELLER.HYPER,
    filename: 'test/promotions20260209194005_all_success_hyper.csv',
    outcome: 'ALL_SUCCESS',
    referenceIds: [10102996],
  },
  {
    id: 'TC_09',
    title: 'some data not valid -- gofresh (seller 92)',
    sellerId: SELLER.GOFRESH,
    filename: 'test/promotions20260209194005_some_success_gofresh.csv',
    outcome: 'PARTIAL',
    referenceIds: [10102995],
  },
  {
    id: 'TC_10',
    title: 'all data not valid (seller 92)',
    sellerId: SELLER.GOFRESH,
    filename: 'test/promotions20260209194005_all_invalid.csv',
    outcome: 'ALL_FAIL',
    absentReferenceIds: [],
  },
];

// --- TC_11: same filename sent again while its job is still running ------
const DUPLICATE_JOB_CASE = {
  id: 'TC_11',
  title: 'fail when the same filename already has a job PROCESSING',
  sellerId: SELLER.GOFRESH,
  filename: 'test/promotions20260209194005_all_success_gofresh.csv',
  expectedMsg: (filename) => `a job for file ${filename} is already being processed`,
};

module.exports = {
  FUNCTION_NAME,
  VALIDATION_CASES,
  FILE_LEVEL_CASES,
  IMPORT_CASES,
  DUPLICATE_JOB_CASE,
};
