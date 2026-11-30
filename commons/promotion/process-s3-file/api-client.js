const { PROCESS_S3_ENDPOINTS } = require('../../../endpoints/promotion/process-s3-file/endpoints');
const { setAssertionEndpoint } = require('../../../report/expect-report');
const { createPostmanATid } = require('../postman-flow-helpers');

// Headers follow the Postman collection / QA sheets: every call sends A-Tid
// + Seller-Id, and get_s3_job_status additionally sends
// "Authorization: Bearer test-token" (a fixed test token in the
// collection, not a real credential).
const JOB_STATUS_AUTH = 'Bearer test-token';

// sellerId: a value -> sent as the Seller-Id header; null -> header not
// sent at all; '' -> header sent with an empty value (the two halves of
// import_lotuss_promotion TC_01).
// payload: an object -> JSON body; undefined -> no body at all (TC_04
// "Validate Body not json").
async function postJson(request, url, sellerId, payload, extraHeaders = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'A-Tid': createPostmanATid(),
    ...extraHeaders,
  };
  if (sellerId !== null) headers['Seller-Id'] = `${sellerId}`;
  const options = { headers };
  if (payload !== undefined) options.data = payload;

  const response = await request.post(url, options);
  const requestBody = payload === undefined ? '(no body sent)' : payload;
  const responseText = await response.text();
  let responseBody;
  try {
    responseBody = JSON.parse(responseText);
  } catch (error) {
    const preview = responseText.replace(/\s+/g, ' ').trim().slice(0, 1200);
    setAssertionEndpoint(response, 'POST', { requestBody, responseBody: preview });
    throw new Error(
      `POST ${url}: non-JSON response (HTTP ${response.status()}): ${preview}`,
      { cause: error },
    );
  }

  // Every expect() made afterwards is attributed to this call in
  // report/custom-reporter.js's HTML report.
  setAssertionEndpoint(response, 'POST', { requestBody, responseBody });
  return { response, responseBody, requestBody };
}

function processS3File(request, sellerId, body) {
  return postJson(request, PROCESS_S3_ENDPOINTS.processS3FileUrl, sellerId, body);
}

function getS3JobStatus(request, sellerId, jobCode) {
  return postJson(
    request,
    PROCESS_S3_ENDPOINTS.getS3JobStatusUrl,
    sellerId,
    { job_code: jobCode },
    { Authorization: JOB_STATUS_AUTH },
  );
}

// body e.g. { filter: { reference_id: 10102944 } } / { filter: { promotion_id: 123 } }
function getPromos(request, sellerId, body) {
  return postJson(request, PROCESS_S3_ENDPOINTS.getPromosUrl, sellerId, body);
}

function getPromoDetail(request, sellerId, promotionIds) {
  return postJson(request, PROCESS_S3_ENDPOINTS.getPromoDetailUrl, sellerId, {
    promotion_ids: promotionIds,
  });
}

function updatePromo(request, sellerId, body) {
  return postJson(request, PROCESS_S3_ENDPOINTS.updatePromoUrl, sellerId, body);
}

module.exports = {
  processS3File,
  getS3JobStatus,
  getPromos,
  getPromoDetail,
  updatePromo,
};
