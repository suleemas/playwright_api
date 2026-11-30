async function jsonResponse(response) {
  return {
    response,
    body: await response.json().catch(() => null),
  };
}

async function getJson(request, url, headers = {}) {
  return jsonResponse(await request.get(url, { headers }));
}

async function postJson(request, url, data, headers = {}) {
  return jsonResponse(await request.post(url, {
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    data,
  }));
}

async function postKongJson(request, url, data, headers = {}) {
  const kongHeaders = { ...headers };
  if (!kongHeaders.A_tid) kongHeaders.A_tid = '88888888';
  return postJson(request, url, data, kongHeaders);
}

async function deleteJson(request, url, options = {}) {
  return jsonResponse(await request.delete(url, options));
}

module.exports = {
  jsonResponse,
  getJson,
  postJson,
  postKongJson,
  deleteJson,
};
