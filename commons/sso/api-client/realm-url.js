function withRealm(url, realm, segmentsAfterRealm = 0) {
  if (!realm) return url;

  const segments = url.split('/');
  const realmIndex = segments.length - segmentsAfterRealm - 1;
  if (realmIndex < 3 || !segments[realmIndex]) {
    throw new Error(`Could not locate realm segment in URL: ${url}`);
  }
  segments[realmIndex] = encodeURIComponent(realm);
  return segments.join('/');
}

module.exports = { withRealm };
