// A POST endpoint that runs `git fetch` must not be drivable from another site.
// A cross-origin form can POST without a preflight request, so the JSON content
// type (which a form cannot set) and the fetch-metadata header decide; Origin is
// checked whenever the browser sends it.

const JSON_TYPE = 'application/json';
const VIDEO_TYPE = 'video/';

export function isJsonRequest(headers) {
  return String(headers['content-type'] ?? '')
    .toLowerCase()
    .startsWith(JSON_TYPE);
}

/**
 * A video upload is either a `video/*` body or a raw binary stream. A missing
 * content type is tolerated for the empty-body "create a job" call.
 */
export function isVideoUploadRequest(headers) {
  const type = String(headers['content-type'] ?? '')
    .toLowerCase()
    .split(';')[0]
    .trim();
  if (!type) return true;
  return type.startsWith(VIDEO_TYPE) || type === 'application/octet-stream';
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
