// A POST endpoint that runs `git fetch` must not be drivable from another site.
// A cross-origin form can POST without a preflight request, so the JSON content
// type (which a form cannot set) and the fetch-metadata header decide; Origin is
// checked whenever the browser sends it.

const JSON_TYPE = 'application/json';

export function isJsonRequest(headers) {
  return String(headers['content-type'] ?? '')
    .toLowerCase()
    .startsWith(JSON_TYPE);
}

export function isSameOriginRequest(headers) {
  const site = headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return false;

  const origin = headers['origin'];
  if (!origin) return true;
  try {
    return new URL(origin).host === String(headers['host'] ?? '');
  } catch {
    return false;
  }
}
