// Downloads and normalizes SVG logos for techCatalog from Simple Icons CDN.
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const LOGOS_DIR = join(__dirname, '../public/logos');

if (!existsSync(LOGOS_DIR)) {
  mkdirSync(LOGOS_DIR, { recursive: true });
}

// Maps our icon key to the simple-icons slug
const TECH_ICONS_TO_FETCH = {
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
};

async function downloadLogo(key, slug) {
  const targetPath = join(LOGOS_DIR, `${key}.svg`);
  if (existsSync(targetPath)) {
    console.log(`[skip] ${key}.svg already exists`);
    return;
  }

  // Try cdn.simpleicons.org first, then jsdelivr
  const urls = [
    `https://cdn.simpleicons.org/${slug}`,
    `https://cdn.jsdelivr.net/npm/simple-icons@v11/icons/${slug}.svg`,
  ];

  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        let svg = await res.text();
        // Remove title tag to keep SVGLoader purely focused on paths
        svg = svg.replace(/<title>.*?<\/title>/gi, '');
        // Strip stroke-related attributes if any
        writeFileSync(targetPath, svg, 'utf-8');
        console.log(`[done] ${key}.svg downloaded from ${url}`);
        return;
      }
    } catch (err) {
      // try next
    }
  }

  console.error(`[error] Could not download SVG for ${key} (slug: ${slug})`);
}

async function run() {
  console.log(`Downloading ${Object.keys(TECH_ICONS_TO_FETCH).length} tech SVGs...`);
  for (const [key, slug] of Object.entries(TECH_ICONS_TO_FETCH)) {
    await downloadLogo(key, slug);
  }
  console.log('Finished downloading tech SVGs.');
}

run();
