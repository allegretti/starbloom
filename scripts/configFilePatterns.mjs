// Source of truth for config file patterns that belong to the "Configs" group.
// If a matching file exists in the project root (and is not gitignored),
// it becomes a node under the configs group.

export const LOCKFILE_PATTERNS = [
  'yarn.lock',
  'package-lock.json',
  'pnpm-lock.yaml',
  'bun.lockb',
  'npm-shrinkwrap.json',
];

export const CONFIG_FILE_PATTERNS = [
  // Package management & Node.js core (excluding package lockfiles)
  'pnpm-workspace.yaml',
  '.npmrc',
  '.yarnrc',
  '.node-version',
  '.nvmrc',
  '.tool-versions',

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

  // Framework config
  'next.config.js',
  'next.config.mjs',
  'sandbox.config.json',

  // Bundlers & build tools
  'turbo.json',

  // Testing
  'jest.config.js',
  'jest.config.ts',
  'vitest.config.ts',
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
  'vercel.json',
  'netlify.toml',
];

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

  // Jest
  'jest.config.js': 'jest',
  'jest.config.ts': 'jest',
};

export function techIconFor(pattern) {
  return CONFIG_TECH_ICONS[pattern] ?? null;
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
};

export function colorsFor(pattern) {
  const [color, textBgColor] = CONFIG_FILE_COLORS[pattern] ?? [DEFAULT_COLOR, DEFAULT_TEXT_BG];
  return { color, textBgColor };
}
