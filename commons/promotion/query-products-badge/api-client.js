const { PROMOTION_BADGE_ENDPOINTS } = require('../../../endpoints/promotion/query-products-badge/endpoints');

async function post(request, url, sellerId, body, aTid = 'aaa') {
  const response = await request.post(url, {
    headers: {
      'A-Tid': aTid,
      'Seller-Id': String(sellerId),
      'Content-Type': 'application/json',
    },
    data: body,
  });
  let responseBody;
  try {
    responseBody = await response.json();
  } catch {
    responseBody = await response.text();
  }
  return { response, responseBody };
}

const apiClient = {
  createPromo: (request, sellerId, body) => post(request, PROMOTION_BADGE_ENDPOINTS.createPromoUrl, sellerId, body),
  updatePromo: (request, sellerId, body) => post(request, PROMOTION_BADGE_ENDPOINTS.updatePromoUrl, sellerId, body, 'PM-hpcproxy-0309-102539-82'),
  getPromoDetail: (request, sellerId, body) => post(request, PROMOTION_BADGE_ENDPOINTS.getPromoDetailUrl, sellerId, body),
  queryProductsBadge: (request, sellerId, body) => post(request, PROMOTION_BADGE_ENDPOINTS.queryProductsBadgeUrl, sellerId, body),
};

module.exports = apiClient;
