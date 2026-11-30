const { USO_ENDPOINTS } = require('../../../endpoints/uso/search-image/endpoints');

async function searchImage(request, body) {
  const response = await request.post(USO_ENDPOINTS.searchImageUrl, {
    headers: {
      'Content-Type': 'application/json',
    },
    data: body,
  });
  const responseBody = await response.json();
  return { response, responseBody };
}

// Sends `rawBody` (a literal string) as-is, bypassing the normal JSON.stringify
// that `data: <object>` goes through. Needed for cases the spec calls out that
// a JS object/number literal cannot express exactly: a second JSON document or
// trailing text appended after a valid JSON body (Content-Type condition), and
// an integer literal beyond Number.MAX_SAFE_INTEGER (e.g. an ID above int64 max)
// that JSON.stringify would silently round.
async function searchImageRaw(request, rawBody) {
  const response = await request.post(USO_ENDPOINTS.searchImageUrl, {
    headers: {
      'Content-Type': 'application/json',
    },
    data: rawBody,
  });
  const responseBody = await response.json();
  return { response, responseBody };
}

const apiClient = {
  searchImage,
  searchImageRaw,
};

module.exports = apiClient;
