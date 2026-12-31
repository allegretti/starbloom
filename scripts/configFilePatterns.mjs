// Source of truth for config file patterns that belong to the "Configs" group.
// If a matching file exists in the project root (and is not gitignored),
// it becomes a node under the configs group.

import { findTechForFile, findTechForFolder } from './techCatalog.mjs';

export const LOCKFILE_PATTERNS = [
  'yarn.lock',
  'package-lock.json',
  'pnpm-lock.yaml',
  'bun.lockb',
  'npm-shrinkwrap.json',
  'uv.lock',
];

export const LOCKFILE_TECH_ICONS = { 'uv.lock': 'uv' };

export const CONFIG_FILE_PATTERNS = [
  // Package management & Node.js core (excluding package lockfiles)
  'pnpm-workspace.yaml',
  '.npmrc',
  '.yarnrc',
  '.node-version',
  '.nvmrc',
  '.tool-versions',
  'mise.toml',
  '.mise.toml',

  // Compilers & transpilers
  'tsconfig.json',
  'jsconfig.json',
  'babel.config.js',
  '.babelrc',

  // Code quality & formatting
  '.eslintrc',
  '.eslintrc.json',
  'eslint.config.js',
  '.eslintignore',
  '.prettierrc',
  '.prettierrc.json',
  'prettier.config.js',
  '.prettierignore',
  '.editorconfig',
  '.zed/settings.json',
  'biome.json',
  '.oxlintrc.json',
  'oxlint.json',

  // Framework config
  'next.config.js',
  'next.config.mjs',
  'next-env.d.ts',
  '.next-env.d.ts',
  'sandbox.config.json',

  // Bundlers & build tools
  'turbo.json',
  'vite.config.js',
  'vite.config.ts',
  'vite.config.mjs',
  'webpack.config.js',
  'webpack.config.ts',
  'rollup.config.js',
  'rollup.config.ts',
  'tailwind.config.js',
  'tailwind.config.ts',
  'tailwind.config.cjs',
  'postcss.config.js',
  'postcss.config.cjs',

  // Testing
  'jest.config.js',
  'jest.config.ts',
  'vitest.config.ts',
  'vitest.config.js',
  'playwright.config.ts',
  'cypress.config.js',
  'cypress.config.ts',

  // Environment variables
  '.env',
  '.env.example',
  '.env.template',
  '.env.local',
  '.env.development',
  '.env.production',

  // Git
  '.gitignore',
  '.gitattributes',

  // Local automation & git hooks
  'lint-staged.config.js',
  '.lintstagedrc',

  // Containers & infrastructure
  'Dockerfile',
  'docker-compose.yml',
  'docker-compose.yaml',
  'compose.yaml',
  'compose.yml',
  '.dockerignore',
  'vercel.json',
  'netlify.toml',
  'schema.prisma',
  'drizzle.config.ts',

  // Kubernetes, Helm & IaC configs
  'Chart.yaml',
  'Chart.lock',
  'values.yaml',
  'kustomization.yaml',
  'kustomization.yml',
  'terraform.tfvars',

  // CI/CD configs
  '.gitlab-ci.yml',
  'Jenkinsfile',

  // Mobile & Polyglot Framework configs
  'metro.config.js',
  'metro.config.ts',
  'react-native.config.js',
  'pubspec.yaml',
  'routes.rb',
  'database.yml',

  // Enterprise Backend & .NET / Java configs
  'global.json',
  'appsettings.json',
  'application.properties',
  'application.yml',

  // Modern Web & Native Language configs
  'manage.py',
  'artisan',
  'go.mod',
  'go.sum',
  'Cargo.toml',
  'Cargo.lock',
  'Package.swift',
  'Podfile',
  'build.sbt',
  'mix.exs',
  'mix.lock',
  'cabal.project',
  'stack.yaml',
  'project.clj',
  'deps.edn',
  'build.zig',
  'build.zig.zon',
  'flake.nix',
  'flake.lock',
  'default.nix',
  'shell.nix',
  'rebar.config',
  'rebar.lock',
  'dune',
  'dune-project',
  'cpanfile',
  'project.godot',

  // AI & Model configs
  'Modelfile',

  // Monorepo, Release & API Spec configs
  'nx.json',
  'project.json',
  'workspace.json',
  'lerna.json',
  'openapi.yaml',
  'openapi.json',
  'swagger.yaml',
  'swagger.json',
  'buf.yaml',
  'buf.gen.yaml',

  // Streaming, Messaging & ORM configs
  'kafka.properties',
  'rabbitmq.conf',
  'kysely.config.ts',
  'kysely.config.js',
  'ormconfig.json',
  'ormconfig.ts',
  'ormconfig.js',
  'mikro-orm.config.ts',
  'mikro-orm.config.js',
  'knexfile.js',
  'knexfile.ts',

  // Auth, Security & Smart Contract configs
  'auth.config.ts',
  'auth.config.js',
  'hardhat.config.ts',
  'hardhat.config.js',
  'foundry.toml',
  'truffle-config.js',
  '.snyk',

  // Headless CMS & Content Platform configs
  'sanity.config.ts',
  'sanity.config.js',
  'sanity.cli.ts',
  'sanity.cli.js',
  'payload.config.ts',
  'payload.config.js',

  // Search Engine & Vector Database configs
  'elasticsearch.yml',
  'opensearch.yml',
  'meilisearch.toml',

  // Observability & APM configs
  'sentry.client.config.ts',
  'sentry.client.config.js',
  'sentry.server.config.ts',
  'sentry.server.config.js',
  'sentry.edge.config.ts',
  'sentry.edge.config.js',
  'sentry.properties',
  'otel-collector-config.yaml',
  'otel-collector.yaml',
  'otel.config.ts',
  'prometheus.yml',
  'prometheus.yaml',

  // Modern Serverless & App IaC configs
  'wrangler.jsonc',
  'sst.config.ts',
  'sst.config.js',
  'serverless.yml',
  'serverless.yaml',
  'serverless.ts',
  'serverless.js',
  'cdk.json',
  'cdk.context.json',

  // Background Job & Durable Workflow configs
  'temporal.yaml',
  'temporal.yml',
  'inngest.config.ts',
  'inngest.config.js',
  'trigger.config.ts',
  'trigger.config.js',

  // Parser & Minifier configs
  'terser.config.js',
  'terser.config.json',
  '.terserrc',
];

export const NESTED_CONFIG_FILE_PATTERNS = CONFIG_FILE_PATTERNS.filter((pattern) => pattern.includes('/'));

// Curated keywords for technologies that can appear in root config files.
export const KNOWN_TECH_KEYWORDS = {
  next: { icon: 'next', color: '#FFFFFF', textBgColor: '#333333' },
  react: { icon: 'react', color: '#1B84C4', textBgColor: '#2196F3' },
  typescript: { icon: 'typescript', color: '#3178C6', textBgColor: '#245A94' },
  ts: { icon: 'typescript', color: '#3178C6', textBgColor: '#245A94' },
  javascript: { icon: 'javascript', color: '#F7DF1E', textBgColor: '#B8A103' },
  js: { icon: 'javascript', color: '#F7DF1E', textBgColor: '#B8A103' },
  eslint: { icon: 'eslint', color: '#4B32C3', textBgColor: '#3A2699' },
  prettier: { icon: 'prettier', color: '#F7B93E', textBgColor: '#B8860B' },
  jest: { icon: 'jest', color: '#99425B', textBgColor: '#7A2F45' },
  vitest: { icon: 'vitest', color: '#FCC72B', textBgColor: '#C4971A' },
  three: { icon: 'three', color: '#049EF4', textBgColor: '#1B6CA8' },
  styled: { icon: 'styled', color: '#DB7093', textBgColor: '#B05070' },
  tailwind: { icon: 'tailwind', color: '#38B2AC', textBgColor: '#2C8A85' },
  postcss: { icon: 'postcss', color: '#DD3A0A', textBgColor: '#B32E08' },
  babel: { icon: 'babel', color: '#F9DC3E', textBgColor: '#C2AA22' },
  vite: { icon: 'vite', color: '#BD34FE', textBgColor: '#7B22A8' },
  webpack: { icon: 'webpack', color: '#8DD6F9', textBgColor: '#2979B9' },
  turbo: { icon: 'turborepo', color: '#0070F3', textBgColor: '#0051B3' },
  docker: { icon: 'docker', color: '#2496ED', textBgColor: '#1B73B8' },
  prisma: { icon: 'prisma', color: '#2D3748', textBgColor: '#1E293B' },
};

/**
 * Checks if a filename matches a known technology keyword (e.g. 'next-env.d.ts' or '.eslintrc').
 */
export function matchKnownTech(name) {
  const clean = name.startsWith('.') ? name.slice(1) : name;
  const lower = clean.toLowerCase();
  const tokens = lower.split(/[-_.]/);
  const firstToken = tokens[0] ?? '';

  if (firstToken && KNOWN_TECH_KEYWORDS[firstToken]) {
    return KNOWN_TECH_KEYWORDS[firstToken];
  }

  for (const [key, tech] of Object.entries(KNOWN_TECH_KEYWORDS)) {
    if (firstToken.startsWith(key)) {
      return tech;
    }
  }

  return null;
}

// Main tech icon for config files that have a dedicated logo.
// These nodes render the tech icon as main + the gear ('configs') as badge.
export const CONFIG_TECH_ICONS = {
  // ESLint
  '.eslintrc': 'eslint',
  '.eslintrc.json': 'eslint',
  'eslint.config.js': 'eslint',
  '.eslintignore': 'eslint',

  // Prettier
  '.prettierrc': 'prettier',
  '.prettierrc.json': 'prettier',
  'prettier.config.js': 'prettier',
  '.prettierignore': 'prettier',

  // TypeScript
  'tsconfig.json': 'typescript',
  'jsconfig.json': 'typescript',

  // Next.js
  'next.config.js': 'next',
  'next.config.mjs': 'next',
  'next-env.d.ts': 'next',
  '.next-env.d.ts': 'next',

  // Jest
  'jest.config.js': 'jest',
  'jest.config.ts': 'jest',

  // Build tools & Bundlers
  'vite.config.js': 'vite',
  'vite.config.ts': 'vite',
  'vite.config.mjs': 'vite',
  'tailwind.config.js': 'tailwind',
  'tailwind.config.ts': 'tailwind',
  'tailwind.config.cjs': 'tailwind',
  'turbo.json': 'turborepo',
  'biome.json': 'biome',
  'vitest.config.ts': 'vitest',
  'vitest.config.js': 'vitest',
  'playwright.config.ts': 'playwright',
  'cypress.config.ts': 'cypress',
  'cypress.config.js': 'cypress',
  Dockerfile: 'docker',
  'docker-compose.yml': 'docker',
  'schema.prisma': 'prisma',
};

export function techIconFor(pattern) {
  const catalogTech = findTechForFile(pattern);
  if (catalogTech && catalogTech.key) {
    return catalogTech.key;
  }
  return CONFIG_TECH_ICONS[pattern] ?? matchKnownTech(pattern)?.icon ?? null;
}

const DEFAULT_COLOR = '#9AA7B8';
const DEFAULT_TEXT_BG = '#6E7A8A';

export const CONFIG_FILE_COLORS = {
  '.eslintrc': ['#4B32C3', '#3A2699'],
  '.eslintrc.json': ['#4B32C3', '#3A2699'],
  'eslint.config.js': ['#4B32C3', '#3A2699'],
  '.eslintignore': ['#4B32C3', '#3A2699'],
  '.prettierrc': ['#F7B93E', '#B8860B'],
  '.prettierrc.json': ['#F7B93E', '#B8860B'],
  'prettier.config.js': ['#F7B93E', '#B8860B'],
  '.prettierignore': ['#F7B93E', '#B8860B'],
  'next.config.js': ['#FFFFFF', '#333333'],
  'next.config.mjs': ['#FFFFFF', '#333333'],
  'next-env.d.ts': ['#FFFFFF', '#333333'],
  '.next-env.d.ts': ['#FFFFFF', '#333333'],
  'tsconfig.json': ['#3178C6', '#245A94'],
  'jsconfig.json': ['#3178C6', '#245A94'],
  '.gitignore': ['#F05033', '#C4402A'],
  '.gitattributes': ['#F05033', '#C4402A'],
  'yarn.lock': ['#2C8EBB', '#1F6A8A'],
  'package-lock.json': ['#CB3837', '#9E2A2A'],
  'pnpm-lock.yaml': ['#F69220', '#B86D18'],
  'bun.lockb': ['#FBF0DF', '#4A3525'],
  '.nvmrc': ['#388E3C', '#2E7D32'],
  '.node-version': ['#388E3C', '#2E7D32'],
  '.tool-versions': ['#388E3C', '#2E7D32'],
  Dockerfile: ['#2496ED', '#1B73B8'],
  'docker-compose.yml': ['#2496ED', '#1B73B8'],
  'vercel.json': ['#FFFFFF', '#333333'],
  'jest.config.js': ['#C21325', '#9C0F1E'],
  'jest.config.ts': ['#C21325', '#9C0F1E'],
  'vite.config.js': ['#646CFF', '#4338CA'],
  'vite.config.ts': ['#646CFF', '#4338CA'],
  'vite.config.mjs': ['#646CFF', '#4338CA'],
  'tailwind.config.js': ['#06B6D4', '#0891B2'],
  'tailwind.config.ts': ['#06B6D4', '#0891B2'],
  'tailwind.config.cjs': ['#06B6D4', '#0891B2'],
  'turbo.json': ['#EF4444', '#B91C1C'],
  'biome.json': ['#60A5FA', '#1D4ED8'],
  'vitest.config.ts': ['#FCC72B', '#B45309'],
  'vitest.config.js': ['#FCC72B', '#B45309'],
  'playwright.config.ts': ['#2EAD33', '#15803D'],
  'cypress.config.ts': ['#69D3A7', '#047857'],
  'cypress.config.js': ['#69D3A7', '#047857'],
};

export function colorsFor(pattern) {
  if (CONFIG_FILE_COLORS[pattern]) {
    const [color, textBgColor] = CONFIG_FILE_COLORS[pattern];
    return { color, textBgColor };
  }
  const tech = matchKnownTech(pattern);
  if (tech) {
    return { color: tech.color, textBgColor: tech.textBgColor };
  }
  const catalogTech = findTechForFile(pattern);
  if (catalogTech) {
    return { color: catalogTech.color, textBgColor: catalogTech.textBgColor };
  }
  return { color: DEFAULT_COLOR, textBgColor: DEFAULT_TEXT_BG };
}

/**
 * Returns true if a file should be treated as a config under the Configs group.
 */
export function isConfigFile(name) {
  if (CONFIG_FILE_PATTERNS.includes(name)) return true;
  return Boolean(matchKnownTech(name));
}

export const KNOWN_FOLDER_TECH = {
  react: { icon: 'react', color: '#1B84C4', textBgColor: '#2196F3' },
  typescript: { icon: 'typescript', color: '#3178C6', textBgColor: '#245A94' },
  javascript: { icon: 'javascript', color: '#F7DF1E', textBgColor: '#B8A103' },
  next: { icon: 'next', color: '#FFFFFF', textBgColor: '#333333' },
  jest: { icon: 'jest', color: '#99425B', textBgColor: '#7A2F45' },
  styled: { icon: 'styled', color: '#DB7093', textBgColor: '#B05070' },
  scripts: { icon: 'scripts', color: '#f59e0b', textBgColor: '#b45309' },
  folder: { icon: 'folder', color: '#E3A857', textBgColor: '#8A6420' },
};

/**
 * Detects context-aware technology for a directory based on its path and files.
 */
export function detectFolderTech(folderPath, files = []) {
  const parts = folderPath.split('/').filter(Boolean);
  const basename = (parts[parts.length - 1] ?? '').toLowerCase();

  // Next.js routing folders
  if (basename === 'pages' || basename === 'app' || parts.includes('pages') || parts.includes('app')) {
    return KNOWN_FOLDER_TECH.next;
  }

  // Scripts / CLI folders
  if (basename === 'scripts' || basename === 'bin') {
    return KNOWN_FOLDER_TECH.scripts;
  }

  // Testing folders
  if (
    basename === 'test' ||
    basename === 'tests' ||
    basename === '__tests__' ||
    basename === 'spec' ||
    basename === 'specs'
  ) {
    return KNOWN_FOLDER_TECH.jest;
  }

  // Styles folders
  if (basename === 'styles' || basename === 'style' || basename === 'css') {
    return KNOWN_FOLDER_TECH.styled;
  }

  // Check tech catalog folder matcher
  const catalogFolder = findTechForFolder(folderPath, files);
  if (catalogFolder) {
    return {
      icon: catalogFolder.key,
      color: catalogFolder.color,
      textBgColor: catalogFolder.textBgColor,
    };
  }

  // Inspect files within the folder
  if (Array.isArray(files) && files.length > 0) {
    if (files.some((f) => f.endsWith('.tsx') || f.endsWith('.jsx'))) {
      return KNOWN_FOLDER_TECH.react;
    }
    if (files.some((f) => f.includes('.test.') || f.includes('.spec.'))) {
      return KNOWN_FOLDER_TECH.jest;
    }
    if (files.some((f) => f.endsWith('.styled.ts') || f.endsWith('.styled.tsx') || f.endsWith('.module.css'))) {
      return KNOWN_FOLDER_TECH.styled;
    }
    if (files.some((f) => f.endsWith('.ts') || f.endsWith('.d.ts'))) {
      return KNOWN_FOLDER_TECH.typescript;
    }
    if (files.some((f) => f.endsWith('.js') || f.endsWith('.mjs') || f.endsWith('.cjs'))) {
      return KNOWN_FOLDER_TECH.javascript;
    }
  }

  return KNOWN_FOLDER_TECH.folder;
}
