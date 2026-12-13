export const MAX_VIDEO_UPLOAD_BYTES = 150 * 1024 * 1024;

export class PayloadTooLargeError extends Error {
  constructor(maxBytes: number) {
    super(`Upload exceeds maximum allowed size (${Math.round(maxBytes / (1024 * 1024))}MB)`);
    this.name = 'PayloadTooLargeError';
  }
}

export async function readStreamToBuffer(
  stream: NodeJS.ReadableStream,
  maxBytes = MAX_VIDEO_UPLOAD_BYTES,
): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  for await (const chunk of stream) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.byteLength;
    if (totalBytes > maxBytes) {
      throw new PayloadTooLargeError(maxBytes);
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}
