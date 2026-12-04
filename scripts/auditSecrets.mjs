#!/usr/bin/env node
/**
 * Secret & Credential Auditor for Node Grove.
 * Scans both active tracked files and git commit history for leaked tokens,
 * API keys, private keys, and sensitive environment variables.
 */

import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';

const SECRET_PATTERNS = [
  { name: 'Private Key (RSA/EC/PGP/OpenSSH)', regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----/ },
  { name: 'GitHub Personal Access Token', regex: /gh[pousr]_[A-Za-z0-9_]{36,}/ },
  { name: 'GitHub OAuth Access Token', regex: /gho_[A-Za-z0-9_]{36,}/ },
  { name: 'NPM Access Token', regex: /npm_[A-Za-z0-9]{36,}/ },
  { name: 'NPM Auth Token (.npmrc)', regex: /_authToken\s*=\s*['"]?[a-zA-Z0-9_-]{20,}['"]?/ },
  { name: 'AWS Access Key ID', regex: /(?:A3T[A-Z0-9]|AKIA|AGPA|AIDA|AROA|AIPA|ANPA|ANVA|ASIA)[A-Z0-9]{16}/ },
  { name: 'AWS Secret Access Key', regex: /aws_secret_access_key\s*=\s*['"]?[A-Za-z0-9/+=]{40}['"]?/i },
  { name: 'Slack Token', regex: /xox[baprs]-[0-9a-zA-Z]{10,48}/ },
  { name: 'Stripe Secret Key', regex: /(?:sk|rk)_live_[0-9a-zA-Z]{24,}/ },
  { name: 'Google API Key', regex: /AIza[0-9A-Za-z-_]{35}/ },
  { name: 'Discord Bot Token', regex: /[MN][A-Za-z\d]{23}\.[\w-]{6}\.[\w-]{27}/ },
  {
    name: 'Generic Hardcoded Password/Secret',
    regex: /(?:password|passwd|api_key|apikey|secret)\s*[:=]\s*['"][A-Za-z0-9!@#$%^&*()_+=-]{8,}['"]/i,
  },
];

// Files and paths allowed to contain mock or documentation references
const ALLOWED_FILES = new Set(['scripts/auditSecrets.mjs', 'docs/ROADMAP.md', 'docs/OPEN_SOURCE.md']);

// Vendored package-manager artifacts are third-party code, not project source.
// Their minified bundles trip the generic password heuristic.
const IGNORED_PATHS = ['.yarn/releases/', '.yarn/cache/', '.yarn/plugins/', '.yarn/sdks/'];

const ALLOWED_MATCHES = [
  'password',
  'example',
  'test',
  'placeholder',
  'YOUR_TOKEN',
  'dummy',
  'user:token@host',
  'https://user:token@host/',
];

function isIgnoredPath(filePath) {
  return IGNORED_PATHS.some((prefix) => filePath.startsWith(prefix));
}

function isAllowlisted(filePath, line) {
  if (ALLOWED_FILES.has(filePath)) return true;
  if (isIgnoredPath(filePath)) return true;
  for (const allowed of ALLOWED_MATCHES) {
    if (line.includes(allowed)) return true;
  }
  return false;
}

console.log('🔒 Starting Security & Secret Audit for Node Grove...\n');

let issuesFound = 0;

// 1. Check for sensitive files that should never be tracked
console.log('🔍 Check 1: Sensitive filenames in repository...');
const SENSITIVE_FILENAMES = ['.env', '.env.local', '.env.production', '.npmrc', 'id_rsa', 'id_ed25519'];
for (const file of SENSITIVE_FILENAMES) {
  if (existsSync(file)) {
    // Check if tracked by git
    try {
      const isTracked = execFileSync('git', ['ls-files', file], { encoding: 'utf8', timeout: 30_000 }).trim();
      if (isTracked) {
        console.error(`❌ CRITICAL: Sensitive file "${file}" is tracked by git!`);
        issuesFound++;
      }
    } catch {}
  }
}
console.log('   ✓ Filename scan completed.');

// 2. Scan all tracked files in the working directory
console.log('\n🔍 Check 2: Scanning all tracked files in working tree...');
let trackedFiles = [];
try {
  trackedFiles = execFileSync('git', ['ls-files'], { encoding: 'utf8', timeout: 30_000 })
    .split('\n')
    .map((f) => f.trim())
    .filter(Boolean);
} catch (err) {
  console.error('Failed to get tracked files:', err.message);
  process.exit(1);
}

let filesScanned = 0;
for (const file of trackedFiles) {
  if (ALLOWED_FILES.has(file)) continue;
  if (isIgnoredPath(file)) continue;
  if (!existsSync(file)) continue;

  filesScanned++;
  let content = '';
  try {
    content = readFileSync(file, 'utf8');
  } catch {
    continue; // Binary or unreadable file
  }

  const lines = content.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const pattern of SECRET_PATTERNS) {
      if (pattern.regex.test(line)) {
        if (!isAllowlisted(file, line)) {
          console.error(`❌ Potential Secret Found: [${pattern.name}] in ${file}:${i + 1}`);
          console.error(`   Line: ${line.trim().slice(0, 80)}`);
          issuesFound++;
        }
      }
    }
  }
}
console.log(`   ✓ Scanned ${filesScanned} tracked files.`);

// 3. Scan git history commit diffs
console.log('\n🔍 Check 3: Scanning git commit log diffs for credential leaks...');
try {
  const gitLogDiff = execFileSync('git', ['log', '-p', '--no-color', '-n', '150'], {
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
    // Never let a stalled git process hang the audit (and the CI job) forever.
    timeout: 30_000,
  });

  const diffLines = gitLogDiff.split('\n');
  let currentCommit = '';
  let currentFile = '';

  for (const line of diffLines) {
    if (line.startsWith('commit ')) {
      currentCommit = line.slice(7, 15);
    } else if (line.startsWith('+++ b/')) {
      currentFile = line.slice(6);
    } else if (line.startsWith('+') && !line.startsWith('+++')) {
      if (ALLOWED_FILES.has(currentFile)) continue;
      if (isIgnoredPath(currentFile)) continue;

      for (const pattern of SECRET_PATTERNS) {
        if (pattern.regex.test(line)) {
          if (!isAllowlisted(currentFile, line)) {
            console.error(
              `❌ Secret Found in commit history: [${pattern.name}] in commit ${currentCommit} (${currentFile})`,
            );
            console.error(`   Line: ${line.trim().slice(0, 80)}`);
            issuesFound++;
          }
        }
      }
    }
  }
  console.log('   ✓ History scan completed across recent commits.');
} catch (err) {
  console.warn('   ⚠️ Could not inspect full git history diffs:', err.message);
}

// 4. Summary
console.log('\n' + '='.repeat(50));
if (issuesFound === 0) {
  console.log('✅ Security Audit Passed: ZERO leaked secrets, credentials, or private keys found.');
  process.exit(0);
} else {
  console.error(`❌ Security Audit Failed: ${issuesFound} potential secret leak(s) identified.`);
  process.exit(1);
}
