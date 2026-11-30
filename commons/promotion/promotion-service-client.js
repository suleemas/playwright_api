const {
  getPromotionEndpoints,
} = require('../../endpoints/promotion/promotion-service-endpoints');
const { setAssertionEndpoint } = require('../../report/expect-report');
const { parsePostmanBody } = require('./postman-flow-helpers');

async function postPromotionRequest(request, definition, variables) {
  if (definition.method !== 'POST') {
    throw new Error(`Unsupported promotion request method: ${definition.method}`);
  }

  const {
    createPromoUrl,
    reservePromoUrl,
    updatePromoUrl,
    getPromoDetailUrl,
    queryProductsBadgeUrl,
  } = getPromotionEndpoints();
  const endpointByPath = {
    '/promotion/create_promo': createPromoUrl,
    '/promotion/reserve_promo/check': reservePromoUrl,
    '/promotion/update_promo': updatePromoUrl,
    '/promotion/v2/get_promo_detail': getPromoDetailUrl,
    '/promotion/query_products_badge': queryProductsBadgeUrl,
  };
  const url = endpointByPath[definition.path];
  if (!url) {
    throw new Error(`Unsupported promotion endpoint path: ${definition.path}`);
  }

  const body = parsePostmanBody(definition.bodyTemplate, variables, definition.name);
  const headers = {
    'Content-Type': 'application/json',
    ...definition.headers,
  };
  for (const [name, value] of Object.entries(headers)) {
    if (typeof value === 'string') {
      headers[name] = value.replace(/\{\{([^}]+)\}\}/g, (placeholder, key) => {
        if (!Object.prototype.hasOwnProperty.call(variables, key)
          || variables[key] === undefined) {
          throw new Error(`${definition.name}: missing Postman variable "${key}"`);
        }
        return String(variables[key]);
      });
    }
  }

  const response = await request.post(url, { headers, data: body });
  const responseText = await response.text();
  let responseBody;
  try {
    responseBody = JSON.parse(responseText);
  } catch (error) {
    const htmlTitle = responseText.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
    const responseDetails = (htmlTitle || responseText)
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1200);
    setAssertionEndpoint(response, definition.method, {
      requestBody: body,
      responseBody: responseDetails,
    });
    throw new Error(
      `${definition.name}: endpoint returned non-JSON response `
        + `(HTTP ${response.status()}, ${response.headers()['content-type'] || 'unknown content type'})`
        + `${responseDetails ? `: ${responseDetails}` : ''}`,
      { cause: error },
    );
  }

  setAssertionEndpoint(response, definition.method, {
    requestBody: body,
    responseBody,
  });
  return { response, body: responseBody, requestBody: body };
}

module.exports = { postPromotionRequest };
