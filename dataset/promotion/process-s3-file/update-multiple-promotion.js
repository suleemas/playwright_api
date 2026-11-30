// Test cases for Jira AZP-14773 -- POST /promotion/process_s3_file with
// function "update_multiple_promotion" (Golang), transcribed from the QA
// sheet PhoenixPromotion_process_s3_file_and_get_s3_job_status_and_webhook,
// tab "update_multiple_promotion".
//
// Expected values follow the sheet's ACTUAL column (real DEV runs) where it
// differs from its Expected column: counters are total_update /
// total_success_update / total_failed_update (Expected: total_import /
// total_success / total_failed), and failed jobs have no top-level
// error_code (Expected: 42100).
//
// NOTE (sheet remark): the JSON files on S3 hold fixed promotion_ids, which
// differ per environment, so each file only works on the env it was
// written for -- the sheet's real run is on DEV (ids 171532-171537 for
// gofresh). If a run fails because promotions are "not found", the file on
// S3 doesn't match this env's data.
//
// No cleanup: this function updates existing promotions in place (the file
// decides each one's fields), it creates nothing new.
//
// Not automated (manual checks in the sheet, Automated = False): step
// "webhook payload" and "Check log grafana".

const { SELLER } = require('./common');

const FUNCTION_NAME = 'update_multiple_promotion';

const IMPORT_CASES = [
  {
    id: 'TC_01',
    title: 'all data valid -- gofresh (seller 92)',
    sellerId: SELLER.GOFRESH,
    filename: 'test/update_multiple_promotion_gofresh.json',
    eventName: 'test_event_gofresh',
    outcome: 'ALL_SUCCESS',
  },
  {
    id: 'TC_01',
    title: 'all data valid -- hyper (seller 93)',
    sellerId: SELLER.HYPER,
    filename: 'test/update_multiple_promotion_hyper.json',
    eventName: 'test_event_hyper',
    outcome: 'ALL_SUCCESS',
  },
  {
    id: 'TC_02',
    title: 'some data not valid (seller 93)',
    sellerId: SELLER.HYPER,
    filename: 'test/update_multiple_promotion_some_data_invalid.json',
    eventName: '',
    outcome: 'PARTIAL',
  },
  {
    id: 'TC_03',
    title: 'all data not valid (seller 93)',
    sellerId: SELLER.HYPER,
    filename: 'test/update_multiple_promotion_all_not_valid.json',
    eventName: '',
    outcome: 'ALL_FAIL',
  },
];

module.exports = {
  FUNCTION_NAME,
  IMPORT_CASES,
};
