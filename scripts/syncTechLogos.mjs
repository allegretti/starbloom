// Downloads and normalizes SVG logos for techCatalog from Simple Icons and Devicon.
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const LOGOS_DIR = join(__dirname, '../public/logos');

if (!existsSync(LOGOS_DIR)) {
  mkdirSync(LOGOS_DIR, { recursive: true });
}

// Maps our icon key to the simple-icons slug or explicit URL
const TECH_ICONS_TO_FETCH = {
  // Existing baseline
  tailwind: 'tailwindcss',
  vite: 'vite',
  vitest: 'vitest',
  vue: 'vuedotjs',
  nuxt: 'nuxtdotjs',
  svelte: 'svelte',
  angular: 'angular',
  astro: 'astro',
  solid: 'solid',
  remix: 'remix',
  gatsby: 'gatsby',
  qwik: 'qwik',
  electron: 'electron',
  sass: 'sass',
  postcss: 'postcss',
  unocss: 'unocss',
  nodejs: 'nodedotjs',
  bun: 'bun',
  deno: 'deno',
  turborepo: 'turborepo',
  webpack: 'webpack',
  rollup: 'rollupdotjs',
  esbuild: 'esbuild',
  babel: 'babel',
  swc: 'swc',
  playwright: 'playwright',
  cypress: 'cypress',
  storybook: 'storybook',
  biome: 'biome',
  express: 'express',
  fastify: 'fastify',
  nestjs: 'nestjs',
  hono: 'hono',
  socketio: 'socketdotio',
  graphql: 'graphql',
  trpc: 'trpc',
  prisma: 'prisma',
  drizzle: 'drizzle',
  postgres: 'postgresql',
  mongodb: 'mongodb',
  redis: 'redis',
  sqlite: 'sqlite',
  supabase: 'supabase',
  redux: 'redux',
  tanstack: 'reactquery',
  docker: 'docker',
  github: 'github',
  vercel: 'vercel',
  netlify: 'netlify',
  python: 'python',
  rust: 'rust',
  go: 'go',
  markdown: 'markdown',
  html: 'html5',
  css: 'css3',
  yaml: 'yaml',

  // Expansion Pack: UI & Design Systems
  radixui: 'radixui',
  shadcnui: 'shadcnui',
  mui: 'mui',
  chakraui: 'chakraui',
  antdesign: 'antdesign',
  lucide: 'lucide',
  fontawesome: 'fontawesome',

  // Expansion Pack: Cloud & DevOps
  aws: 'https://raw.githubusercontent.com/devicons/devicon/master/icons/amazonwebservices/amazonwebservices-plain-wordmark.svg',
  googlecloud: 'googlecloud',
  cloudflare: 'cloudflare',
  kubernetes: 'kubernetes',
  terraform: 'terraform',
  sentry: 'sentry',
  posthog: 'posthog',
  datadog: 'datadog',
  nginx: 'nginx',

  // Expansion Pack: Mobile & Native Runtimes
  tauri: 'tauri',
  expo: 'expo',
  flutter: 'flutter',
  capacitor: 'capacitor',

  // Expansion Pack: Utilities, State & Validation
  zod: 'zod',
  pinia: 'pinia',
  axios: 'axios',
  rxjs: 'reactivex',
  firebase: 'firebase',
  mysql: 'mysql',
  mariadb: 'mariadb',

  // Expansion Pack: AI & ML
  openai: 'https://cdn.jsdelivr.net/npm/simple-icons@latest/icons/openai.svg',
  huggingface: 'huggingface',

  // Expansion Pack: Languages & Assets
  c: 'c',
  cpp: 'cplusplus',
  csharp: 'https://raw.githubusercontent.com/devicons/devicon/master/icons/csharp/csharp-plain.svg',
  java: 'openjdk',
  kotlin: 'kotlin',
  swift: 'swift',
  dart: 'dart',
  php: 'php',
  ruby: 'ruby',
  lua: 'lua',
  bash: 'gnubash',
  svg: 'svg',
  font: 'googlefonts',
};

async function downloadLogo(key, target) {
  const targetPath = join(LOGOS_DIR, `${key}.svg`);
  if (existsSync(targetPath)) {
    return;
  }

  const urls = target.startsWith('http')
    ? [target]
    : [`https://cdn.simpleicons.org/${target}`, `https://cdn.jsdelivr.net/npm/simple-icons@v11/icons/${target}.svg`];

  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        let svg = await res.text();
        svg = svg.replace(/<title>.*?<\/title>/gi, '');
        writeFileSync(targetPath, svg, 'utf-8');
        console.log(`[done] ${key}.svg downloaded`);
        return;
      }
    } catch {
      // try next
    }
  }

  console.error(`[error] Could not download SVG for ${key}`);
}

async function run() {
  console.log(`Downloading logos for ${Object.keys(TECH_ICONS_TO_FETCH).length} technologies...`);
  for (const [key, slugOrUrl] of Object.entries(TECH_ICONS_TO_FETCH)) {
    await downloadLogo(key, slugOrUrl);
  }
  console.log('Finished downloading tech SVGs.');
}

run();
