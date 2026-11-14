import { existsSync, readFileSync, statSync, readdirSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';

const SAFE_PACKAGE_NAME = /^(@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/i;

export function isSafePackageName(name) {
  if (typeof name !== 'string' || !name.trim()) return false;
  if (name.includes('..') || name.startsWith('/') || name.includes('\\')) return false;
  return SAFE_PACKAGE_NAME.test(name);
}

/**
 * Calculates approximate size in bytes of a directory recursively, with a depth limit and file cap to stay ultra fast.
 */
function getDirSize(dirPath, maxFiles = 300, state = { count: 0, size: 0 }) {
  try {
    const entries = readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      if (state.count >= maxFiles) break;
      const full = join(dirPath, entry.name);
      if (entry.isDirectory()) {
        getDirSize(full, maxFiles, state);
      } else if (entry.isFile()) {
        state.count++;
        state.size += statSync(full).size;
      }
    }
  } catch {
    // Ignore access/read errors
  }
  return state.size;
}

export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

export function getPackageInfo(projectPath, packageName) {
  if (!isSafePackageName(packageName)) {
    throw new Error(`Invalid package name: "${packageName}"`);
  }

  const absProjectPath = resolve(projectPath);
  const nodeModulesDir = resolve(absProjectPath, 'node_modules');
  const pkgDir = resolve(nodeModulesDir, ...packageName.split('/'));

  // Ensure path is strictly within node_modules
  if (pkgDir !== nodeModulesDir && !pkgDir.startsWith(nodeModulesDir + sep)) {
    throw new Error('Path traversal detected');
  }

  const pkgJsonPath = join(pkgDir, 'package.json');
  const npmUrl = `https://www.npmjs.com/package/${packageName}`;

  // Check if root package.json exists to determine requested version
  let requestedVersion = null;
  let dependencyType = null;
  const rootPkgPath = join(absProjectPath, 'package.json');
  if (existsSync(rootPkgPath)) {
    try {
      const rootPkg = JSON.parse(readFileSync(rootPkgPath, 'utf8'));
      if (rootPkg.dependencies && rootPkg.dependencies[packageName]) {
        requestedVersion = String(rootPkg.dependencies[packageName]);
        dependencyType = 'dependency';
      } else if (rootPkg.devDependencies && rootPkg.devDependencies[packageName]) {
        requestedVersion = String(rootPkg.devDependencies[packageName]);
        dependencyType = 'devDependency';
      }
    } catch {
      // ignore
    }
  }

  if (!existsSync(pkgJsonPath)) {
    return {
      name: packageName,
      installed: false,
      requestedVersion,
      dependencyType,
      npmUrl,
    };
  }

  let pkg = {};
  try {
    pkg = JSON.parse(readFileSync(pkgJsonPath, 'utf8'));
  } catch {
    return {
      name: packageName,
      installed: false,
      error: 'Corrupted package.json in node_modules',
      requestedVersion,
      dependencyType,
      npmUrl,
    };
  }

  let repoUrl = null;
  if (typeof pkg.repository === 'string') {
    repoUrl = pkg.repository;
  } else if (pkg.repository && typeof pkg.repository.url === 'string') {
    repoUrl = pkg.repository.url;
  }
  if (repoUrl) {
    repoUrl = repoUrl.replace(/^git\+/, '').replace(/\.git$/, '');
    if (repoUrl.startsWith('git://')) {
      repoUrl = 'https://' + repoUrl.slice('git://'.length);
    }
    if (repoUrl.startsWith('github.com')) {
      repoUrl = 'https://' + repoUrl;
    }
  }

  const license = typeof pkg.license === 'string' ? pkg.license : pkg.license?.type || 'Unknown';
  const dependencies = pkg.dependencies ? Object.keys(pkg.dependencies) : [];
  const sizeBytes = getDirSize(pkgDir, 200);

  return {
    name: packageName,
    installed: true,
    version: pkg.version ?? requestedVersion ?? 'unknown',
    requestedVersion,
    dependencyType,
    description: pkg.description || '',
    license,
    homepage: typeof pkg.homepage === 'string' ? pkg.homepage : null,
    repository: repoUrl,
    dependenciesCount: dependencies.length,
    dependencies: dependencies.slice(0, 30),
    resolvedPath: `node_modules/${packageName}`,
    sizeFormatted: formatBytes(sizeBytes),
    sizeBytes,
    npmUrl,
  };
}
