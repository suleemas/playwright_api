const { PROMOTION_ENDPOINTS } = require('../../../endpoints/promotion/filter-promotion-by-product/endpoints');
const { setAssertionEndpoint } = require('../../../report/expect-report');
const { createPostmanATid } = require('../postman-flow-helpers');

// create_promo / update_promo / filter_promotion_by_product all take the
// Seller-Id header (confirmed in the QA spec sheet for create/update;
// sent for filter too for consistency with every other endpoint in this
// repo, even though the sheet's "Header:" line for the filter TCs is
// blank -- filter_promotion_by_product's body also carries its own
// "seller_id" field, so the header is likely redundant there, but
// sending it is harmless).
//
// A-Tid (2026-11-19): confirmed missing from this file's original
// version -- Fuji's own Postman collection (and commons/promotion/
// query-products-badge/api-client.js's established convention) both
// send an A-Tid header on every promotion/* call. Added here too, using
// the same createPostmanATid() helper the rest of the now-consolidated
// promotion module uses, instead of a hardcoded placeholder value.
//
// Reporting (2026-11-19): attachResult()/commons/promotion/result-logger.js
// ("qa-io" attachment, read by the now-removed csv-reporter.js) replaced
// by setAssertionEndpoint() from report/expect-report.js, the shared
// mechanism report/custom-reporter.js's HTML report now relies on across
// every promotion sub-suite (see testcases/promotion/reserve_promo.spec.js).
// Every expect() call made afterwards (assertions.js, the spec file) is
// automatically attributed to whichever call set this most recently.

async function createPromo(request, sellerId, body = {}) {
  const response = await request.post(PROMOTION_ENDPOINTS.createPromoUrl, {
    headers: {
      'Content-Type': 'application/json',
      'Seller-Id': `${sellerId}`,
      'A-Tid': createPostmanATid(),
    },
    data: body,
  });
  const responseBody = await response.json();
  setAssertionEndpoint(response, 'POST', { requestBody: body, responseBody });
  return { response, responseBody };
}

async function updatePromo(request, sellerId, body = {}) {
  const response = await request.post(PROMOTION_ENDPOINTS.updatePromoUrl, {
    headers: {
      'Content-Type': 'application/json',
      'Seller-Id': `${sellerId}`,
      'A-Tid': createPostmanATid(),
    },
    data: body,
  });
  const responseBody = await response.json();
  setAssertionEndpoint(response, 'POST', { requestBody: body, responseBody });
  return { response, responseBody };
}

async function filterPromotionByProduct(request, sellerId, body = {}) {
  const response = await request.post(PROMOTION_ENDPOINTS.filterPromotionByProductUrl, {
    headers: {
      'Content-Type': 'application/json',
      'Seller-Id': `${sellerId}`,
      'A-Tid': createPostmanATid(),
    },
    data: body,
  });
  const responseBody = await response.json();
  setAssertionEndpoint(response, 'POST', { requestBody: body, responseBody });
  return { response, responseBody };
}

const apiClient = {
  createPromo,
  updatePromo,
  filterPromotionByProduct,
};

module.exports = apiClient;
