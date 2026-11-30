// Test cases for Jira AZP-17314 -- POST /promotion/process_s3_file with
// function "import_lotuss_promotion_tier" (Golang version), transcribed
// from the QA sheet (PhoenixPromotion_process_s3_file_fn_import_lotuss_
// promotion_tier) and the Jenkins Postman collection (zJenkinsz 1. Sprint
// Regression).
//
// Target: the Go Core Promotion API on DEV, called directly (see
// endpoints/promotion/process-s3-file/endpoints.js). Expected values follow the QA SHEET, because that is what
// DEV really returns (confirmed 2026-11-19 -- identical responses whether
// called directly or through the HPC Proxy). The Postman collection
// asserts a different envelope and messages that DEV does not return, so
// its values are NOT used:
//   TC_01/02  Postman: code "fail" + error_code 40000/41400 + data.data.msg
//             DEV/sheet: { code: 400, status: "fail", message }
//   TC_02     Postman: "Invalid File format (support only .csv)"
//             DEV/sheet: "Invalid file type"
//   TC_03     Postman: remark.msg "S3 file not found or read error"
//             DEV/sheet: remark '{"msg": "File not found on S3"}'
//   TC_04     Postman: remark "TIER_API"          DEV/sheet: ""
//   TC_05     Postman: remark.msg "CSV header ..." DEV/sheet: ""
//   TC_03/05  Postman: error_code 42100           DEV/sheet: none
//
// `filename` / `verifyGroupIds` may be a plain value or { dev: ..., uat:
// ... }, resolved by resolveForEnv() using process.env.env. Filenames are
// the Postman collection's; the sheet's remarks list split DEV/UAT files
// for TC_07/08 (e.g. "..._some_success_gofresh_not_equal_data") -- switch
// to those here if the combined files misbehave.

const { SELLER } = require('./common');

const FUNCTION_NAME = 'import_lotuss_promotion_tier';

// --- Validation (synchronous 400 from process_s3_file) -----------------
const VALIDATION_CASES = [
  {
    id: 'TC_01',
    title: 'Validate Body: function -- incorrect function name',
    sellerId: SELLER.GOFRESH,
    functionName: 'import_lotuss_promotion_tiers',
    filename: 'test/import_lotuss_promotion_tier.csv',
    expectedMsg: 'Invalid Function',
  },
  {
    id: 'TC_02',
    title: 'Validate Body: data.filename -- incorrect file type (.json)',
    sellerId: SELLER.GOFRESH,
    functionName: FUNCTION_NAME,
    filename: 'test/import_lotuss_promotion_tier_test.json',
    expectedMsg: 'Invalid file type',
  },
  {
    id: 'TC_02',
    title: 'Validate Body: data.filename -- incorrect file type (.xlsx)',
    sellerId: SELLER.GOFRESH,
    functionName: FUNCTION_NAME,
    filename: 'test/import_lotuss_promotion_tier_test.xlsx',
    expectedMsg: 'Invalid file type',
  },
];

// --- File-level problems (job accepted, then fails/empties as a whole) --
// queuedStatus: what process_s3_file must return ("NOT_FAIL" = only check
// status != FAIL, as Postman's TC_04 does). expectedJob.status is the
// final job status (FAIL -> HTTP 400, SUCCESS -> HTTP 200); nothing may be
// processed either way (unless checkCounters: false).
// remark: { equals: '<text>' } | { msg: '<text>' } | null (not checked).
const FILE_LEVEL_CASES = [
  {
    id: 'TC_03',
    title: 'process success but file not found on S3',
    sellerId: SELLER.GOFRESH,
    filename: 'test/import_lotuss_promotion_tier_test.csv',
    queuedStatus: 'IN QUEUE',
    expectedJob: {
      status: 'FAIL',
      remark: { msg: 'File not found on S3' },
    },
  },
  {
    id: 'TC_04',
    title: 'process success but file has header only (no data)',
    sellerId: SELLER.GOFRESH,
    filename: 'test/import_lotuss_promotion_tier_empty_data.csv',
    queuedStatus: 'NOT_FAIL',
    expectedJob: {
      status: 'SUCCESS',
      remark: { equals: '' },
    },
  },
  {
    id: 'TC_05',
    title: 'column not valid -- missing required columns',
    sellerId: SELLER.GOFRESH,
    filename: 'test/import_lotuss_promotion_tier_column_not_required.csv',
    queuedStatus: 'IN QUEUE',
    expectedJob: {
      status: 'FAIL',
      remark: { equals: '' },
    },
  },
  {
    id: 'TC_05',
    title: 'column not valid -- no header columns',
    sellerId: SELLER.GOFRESH,
    filename: 'test/import_lotuss_promotion_tier_no_column.csv',
    queuedStatus: 'IN QUEUE',
    expectedJob: {
      status: 'FAIL',
      remark: { equals: '' },
    },
  },
  {
    id: 'TC_05',
    title: 'column not valid -- column count != data count',
    sellerId: SELLER.GOFRESH,
    filename: 'test/import_lotuss_promotion_tier_column_not_equal_data.csv',
    queuedStatus: 'IN QUEUE',
    expectedJob: {
      status: 'FAIL',
      remark: { equals: '' },
    },
  },
  {
    // Added 2026-11-20 (Fuji): the OLD column_not_equal_data file never
    // had unequal counts -- its header had an extra "name detail" column
    // and every row an extra trailing value, so counts matched but every
    // value from column 3 on sat under the wrong column name (group_id
    // read as "test"). That file was rebuilt to really have unequal
    // counts (case above), and its misaligned shape lives on here.
    // Expected FAIL per the sheet's TC_05 rule ("column != data -> all
    // group fail"). On 2026-11-19 DEV answered the old file with SUCCESS,
    // 0 processed, 0 skipped -- every row silently dropped, likely a bug.
    // Counters not checked: the sheet doesn't say whether the rows count
    // as processed/skipped here.
    id: 'TC_05',
    title: 'column not valid -- data under the wrong column names (counts equal)',
    sellerId: SELLER.GOFRESH,
    filename: 'test/import_lotuss_promotion_tier_column_misaligned_data.csv',
    queuedStatus: 'IN QUEUE',
    expectedJob: {
      status: 'FAIL',
      remark: { equals: '' },
      checkCounters: false,
    },
  },
  {
    // In the sheet only (not in the Postman collection).
    id: 'TC_05',
    title: 'column not valid -- duplicated columns',
    sellerId: SELLER.GOFRESH,
    filename: 'test/import_lotuss_promotion_tier_column_dup.csv',
    queuedStatus: 'IN QUEUE',
    expectedJob: {
      status: 'FAIL',
      remark: { equals: '' },
    },
  },
  {
    // customer_tier sheet, TC_01 (added 2026-11-20): the file is the old
    // 21-column format, without the customer_tier column. Sheet Actual on
    // DEV: queued "IN QUEUE", then FAIL with remark "" and 0 processed /
    // 0 skipped. Step 3 (Google Chat alert) is checked by hand.
    id: 'CT_TC_01',
    title: 'customer_tier -- file has no customer_tier column (gofresh)',
    sellerId: SELLER.GOFRESH,
    filename: 'test/import_lotuss_promotion_tier_not_have_custumer_tier_gofresh.csv',
    queuedStatus: 'IN QUEUE',
    expectedJob: {
      status: 'FAIL',
      remark: { equals: '' },
    },
  },
];

// --- Real imports (TC_06-08) --------------------------------------------
// Expectations from the sheet (Postman has no assertions for these).
// job_code is captured live, then:
//   - ALL_SUCCESS / PARTIAL: every group_id in verifyGroupIds is looked up
//     via get_promos -> v2/get_promo_detail. The job response never lists
//     which groups SUCCEEDED (only skip_group_ids), so these must come from
//     the CSV on S3. Seeded with the group_ids the Postman collection
//     checks; extend/override per env as needed.
//   - ALL_FAIL: every group_id in the job's own skip_group_ids must have
//     no promotion (no config needed).
const IMPORT_CASES = [
  {
    id: 'TC_06',
    title: 'all data valid -- gofresh (seller 92)',
    sellerId: SELLER.GOFRESH,
    filename: 'test/import_lotuss_promotion_tier_all_success_gofreshvv.csv',
    outcome: 'ALL_SUCCESS', // verifies EVERY group in the CSV (local copy)
  },
  {
    id: 'TC_06',
    title: 'all data valid -- hyper (seller 93)',
    sellerId: SELLER.HYPER,
    filename: 'test/import_lotuss_promotion_tier_all_success_hyper.csv',
    outcome: 'ALL_SUCCESS', // verifies EVERY group in the CSV (local copy)
  },
  {
    id: 'TC_07',
    title: 'some data not valid -- gofresh (seller 92)',
    sellerId: SELLER.GOFRESH,
    filename: 'test/import_lotuss_promotion_tier_some_success_gofresh.csv',
    outcome: 'PARTIAL',
    verifyGroupIds: [30374638],
    // Sheet TC_07: "condition (skip ทั้ง group id)" -- one bad row skips
    // the WHOLE group. Group 30374699 (added 2026-11-23, last 2 lines of
    // the CSV): line 56 is valid, line 57 differs only by an unsupported
    // simple_action (price_amount). No group-level rule is broken, so the
    // only reason to skip it is this row-level rule. Must be in
    // skip_group_ids and have no promotion.
    expectSkippedGroupIds: [30374699],
  },
  {
    // customer_tier sheet (added 2026-11-27): every column valid, only
    // customer_tier varies -- empty, "  ", " ", -1, 0, 2, "0,1,1", "[0,1,1]",
    // "1.234567,1", ttest, "ttest,1", "8,8,8", and one 3-tier group with
    // [2] / [0,2,2] / [0,0,0]. Rule: any value is accepted and stored as
    // customer_tier [0] (checked on every promotion in
    // expectTierPromotionDetails). 15 rows -> 13 groups, none skipped.
    id: 'CT_TC_02',
    title: 'customer_tier -- any value is forced to [0] (gofresh, seller 92)',
    sellerId: SELLER.GOFRESH,
    filename: 'test/import_lotuss_promotion_tier_have_custumer_tier_gofresh.csv',
    outcome: 'ALL_SUCCESS', // verifies EVERY group in the CSV (local copy)
  },
  {
    // Same design as CT_TC_02, hyper SKU 57983.
    id: 'CT_TC_03',
    title: 'customer_tier -- any value is forced to [0] (hyper, seller 93)',
    sellerId: SELLER.HYPER,
    filename: 'test/import_lotuss_promotion_tier_have_custumer_tier_hyper.csv',
    outcome: 'ALL_SUCCESS', // verifies EVERY group in the CSV (local copy)
  },
  {
    id: 'TC_08',
    title: 'all data not valid -- hyper (seller 93)',
    sellerId: SELLER.HYPER,
    filename: 'test/import_lotuss_promotion_tier_all_fail_hyper.csv',
    // EXACT (updated 2026-11-23): the file is not "every group skipped".
    // Rules confirmed by dev (Fuji, 2026-11-23):
    //   - website_ids != seller        -> row ignored: not processed, not skipped
    //   - SKU not found                -> processed, NOT skipped, no promotion
    //   - import_behaviour != 1        -> created INACTIVE (== 1 -> active)
    //   - rms_id repeated              -> first row processed, the rest skipped
    // Expected per group (CSV line numbers, header = line 1):
    expected: {
      processed: 19,
      // lines 2-6, 9-11, 15-18, 21-25, 27-29
      skipGroupIds: [
        24074602, 24074603, 24074604, 24074605, 24074606, 24074619, 24074620, 24074621,
        24074625, 24074626, 24074628, 24074629, 24074630, 24074631, 24074632,
      ],
      // lines 7, 8, 14: every row has website_ids != hyper -> ignored
      ignoredGroupIds: [24074607, 24074608, 24074624],
      // line 13: SKU 2026001 does not exist -> processed, not skipped, no promotion
      noPromotionGroupIds: [24074623],
      createdGroups: [
        { groupId: 24074622, active: false }, // line 12: import_behaviour 2 -> inactive
        { groupId: 24074627, active: true }, // lines 19-20: go_fresh row ignored, hyper row imported
        { groupId: 24874299, active: true }, // line 26: first row with rms_id 8268558
      ],
    },
    outcome: 'EXACT',
  },
];

module.exports = {
  FUNCTION_NAME,
  VALIDATION_CASES,
  FILE_LEVEL_CASES,
  IMPORT_CASES,
};
