// Combines package.json + root tree + config files into a single project data
// map compatible with the Tree component (Record<nodeId, TechConfig>).
// Usable as a library (returns data) or CLI (prints JSON to stdout).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { scanRootTree, ROOT_GROUP } from './scanRootTree.mjs';
import { scanConfigFiles, CONFIG_GROUP } from './scanConfigFiles.mjs';

const PACKAGE_JSON_GROUP = {
  icon: 'package.json',
  color: '#cb3837',
  textBgColor: '#e04848',
  label: 'package.json',
  kind: 'group',
  scale: 1.5,
};

const DEPS_GROUP = {
  icon: 'package.json',
  color: '#8b7355',
  textBgColor: '#a08060',
  label: 'Deps',
  kind: 'group',
  scale: 1.2,
};

const DEV_DEPS_GROUP = {
  icon: 'package.json',
  color: '#5d4e37',
  textBgColor: '#7a6a50',
  label: 'Dev Deps',
  kind: 'group',
  scale: 1.2,
};

const SCRIPTS_GROUP = {
  icon: 'scripts',
  color: '#8b4513',
  textBgColor: '#a0522d',
  label: 'Scripts',
  kind: 'group',
  scale: 1.2,
};

// Curated styling for well-known packages. Keys must exist in the client-side
// iconRegistry; unknown packages fall back to a generic hashed color.
const KNOWN_TECH = {
  react: { icon: 'react', color: '#1B84C4', textBgColor: '#2196F3', scale: 1, label: 'React' },
  'react-dom': { icon: 'react', color: '#1B84C4', textBgColor: '#2196F3', scale: 0.6, label: 'React DOM' },
  'react-is': { icon: 'react', color: '#1B84C4', textBgColor: '#2196F3', scale: 0.6, label: 'React Is' },
  next: { icon: 'next', color: '#FFFFFF', textBgColor: '#333333', scale: 0.8, label: 'Next.js' },
  three: { icon: 'three', color: '#049EF4', textBgColor: '#1B6CA8', scale: 0.8, label: 'Three.js' },
  typescript: { icon: 'typescript', color: '#3178C6', textBgColor: '#245A94', scale: 0.8, label: 'TypeScript' },
  javascript: { icon: 'javascript', color: '#F7DF1E', textBgColor: '#B8A103', scale: 0.6, label: 'JavaScript' },
  eslint: { icon: 'eslint', color: '#4B32C3', textBgColor: '#3A2699', scale: 0.8, label: 'ESLint' },
  prettier: { icon: 'prettier', color: '#F7B93E', textBgColor: '#B8860B', scale: 0.6, label: 'Prettier' },
  jest: { icon: 'jest', color: '#99425B', textBgColor: '#7A2F45', scale: 0.6, label: 'Jest' },
  'styled-components': { icon: 'styled', color: '#DB7093', textBgColor: '#B05070', scale: 0.6, label: 'Styled Components' },
  tailwindcss: { icon: null, color: '#38B2AC', textBgColor: '#2C8A85', scale: 0.6, label: 'Tailwind' },
  postcss: { icon: null, color: '#DD3A0A', textBgColor: '#B32E08', scale: 0.5, label: 'PostCSS' },
  autoprefixer: { icon: null, color: '#E76F00', textBgColor: '#B85C00', scale: 0.5, label: 'Autoprefixer' },
  express: { icon: null, color: '#FFFFFF', textBgColor: '#444444', scale: 0.6, label: 'Express' },
  webpack: { icon: null, color: '#8DD6F9', textBgColor: '#2979B9', scale: 0.6, label: 'Webpack' },
  vite: { icon: null, color: '#BD34FE', textBgColor: '#7B22A8', scale: 0.6, label: 'Vite' },
};

const TYPESCRIPT_STYLE = { icon: null, color: '#3178C6', textBgColor: '#245A94', scale: 0.4 };
const SCRIPT_STYLE = { icon: 'script', color: '#8b4513', textBgColor: '#a0522d', scale: 0.8 };
const FALLBACK_STYLE = { icon: null, scale: 0.5 };

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function hslToHex(h, s, l) {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const value = l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return Math.round(255 * value)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function fallbackColor(name) {
  const hue = hashString(name) % 360;
  return {
    color: hslToHex(hue, 55, 45),
    textBgColor: hslToHex(hue, 55, 32),
  };
}

function prettifyName(name) {
  const base = name.startsWith('@') ? name.slice(name.indexOf('/') + 1) : name;
  return base
    .split(/[-_./]/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function styleForPackage(name) {
  if (name.startsWith('@types/')) return { ...TYPESCRIPT_STYLE };
  const known = KNOWN_TECH[name];
  if (known) return { ...known };
  return { ...FALLBACK_STYLE, ...fallbackColor(name) };
}

function nodeForPackage(name, kind) {
  const style = styleForPackage(name);
  let label = style.label;
  if (!label) {
    label = name.startsWith('@types/')
      ? `Types ${prettifyName(name.slice('@types/'.length))}`
      : prettifyName(name);
  }
  return {
    ...style,
    label,
    kind,
  };
}

/**
 * Scans a project directory and returns the full node data map for the Tree.
 * Requires a package.json in rootDir.
 */
export function scanProject(rootDir) {
  const pkg = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8'));

  const data = {
    root: ROOT_GROUP,
    'package.json': PACKAGE_JSON_GROUP,
    deps: DEPS_GROUP,
    devDeps: DEV_DEPS_GROUP,
    'npm-scripts': SCRIPTS_GROUP,
    configs: CONFIG_GROUP,
  };

  const addDeps = (deps, kind) => {
    for (const name of Object.keys(deps ?? {})) {
      data[name] = nodeForPackage(name, kind);
    }
  };

  addDeps(pkg.dependencies, 'dep');
  addDeps(pkg.devDependencies, 'devDep');

  for (const scriptName of Object.keys(pkg.scripts ?? {})) {
    data[`script:${scriptName}`] = {
      ...SCRIPT_STYLE,
      label: scriptName,
      kind: 'devDep',
    };
  }

  Object.assign(data, scanRootTree(rootDir));
  Object.assign(data, scanConfigFiles(rootDir));

  return data;
}

// --- CLI mode: print JSON to stdout ---
const { realpathSync } = await import('node:fs');
const { fileURLToPath } = await import('node:url');
const isMainModule =
  process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  const target = process.argv[2] ?? process.cwd();
  const data = scanProject(target);
  console.log(JSON.stringify(data, null, 2));
}
