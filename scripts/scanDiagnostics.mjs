const MAX_UNREAD_SAMPLE = 50;

export function createScanDiagnostics() {
  return { unreadFiles: [], unreadFileCount: 0, error: null };
}

export function noteUnreadFile(diagnostics, file) {
  diagnostics.unreadFileCount += 1;
  if (diagnostics.unreadFiles.length < MAX_UNREAD_SAMPLE) {
    diagnostics.unreadFiles.push(file);
  }
}

// Diagnostics travel on the scan object but must not become a node in the tree,
// so the property is non-enumerable and `getScanDiagnostics` is the only reader.
export function withDiagnostics(data, diagnostics) {
  Object.defineProperty(data, 'diagnostics', {
    value: diagnostics,
    enumerable: false,
    configurable: true,
  });
  return data;
}

/** Reads the diagnostics attached by `scanProject` (null for older results). */
export function getScanDiagnostics(scan) {
  return scan && typeof scan === 'object' ? (scan.diagnostics ?? null) : null;
}
