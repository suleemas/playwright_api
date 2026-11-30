// Endpoints for POST /promotion/process_s3_file and the APIs its test flows
// use. One spec per process_s3_file function, all in
// testcases/promotion/process-s3-file/:
//   import_lotuss_promotion_tier (AZP-17314)
//   import_lotuss_promotion, create_multiple_promotion,
//   update_multiple_promotion (AZP-14773)
//
// process_s3_file, get_s3_job_status, get_promos and v2/get_promo_detail go
// DIRECTLY to the Go Core Promotion API ({{core-promotion-service}} in the
// Postman collection). Found on real runs (2026-11-19):
//   - UAT refuses every call with HTTP 500 "process_s3_file doesn't support
//     is_use_cpp = true" (its sellers are flagged to use C++) -> run this
//     suite on DEV.
//   - On DEV, direct and HPC Proxy calls returned identical responses.
// update_promo is only used to deactivate the promotions
// create_multiple_promotion creates (commons/promotion/process-s3-file/
// cleanup.js), and goes through the HPC Proxy like every other
// create/update in this repo (README.md > Promotion).
//
// Overrides: CORE_PROMOTION_SERVICE[_<ENV>] and CORE_PROMOTION_HPC_PROXY[_<ENV>]
// -- the same env vars as endpoints/promotion/promotion-service-endpoints.js
// (that shared file is not modified).
const env = (process.env.env || 'dev').toLowerCase();
const ENV = env.toUpperCase();

const defaultServiceBaseUrl = env === 'uat'
  ? 'http://core-promotion-api.uat-ngw.lotussphoenix.com'
  : env === 'dev'
    ? 'http://core-promotion-api.dev-ngw.lotussphoenix.com'
    : `http://core-promotion-api.${env}-ngw.amaze-x.com`;
const serviceBaseUrl = (
  process.env[`CORE_PROMOTION_SERVICE_${ENV}`]
  || process.env.CORE_PROMOTION_SERVICE
  || defaultServiceBaseUrl
).replace(/\/+$/, '');

const proxyBaseUrl = (
  process.env[`CORE_PROMOTION_HPC_PROXY_${ENV}`]
  || process.env.CORE_PROMOTION_HPC_PROXY
  || `http://${env}-hpc-proxy.lotussphoenix.com/hpc-proxy`
).replace(/\/+$/, '');

const PROCESS_S3_ENDPOINTS = {
  processS3FileUrl: `${serviceBaseUrl}/promotion/process_s3_file`,
  getS3JobStatusUrl: `${serviceBaseUrl}/promotion/get_s3_job_status`,
  getPromosUrl: `${serviceBaseUrl}/promotion/get_promos`,
  getPromoDetailUrl: `${serviceBaseUrl}/promotion/v2/get_promo_detail`,
  updatePromoUrl: `${proxyBaseUrl}/promotion/update_promo`,
};

module.exports = { PROCESS_S3_ENDPOINTS };
