// Single source of truth for technology definitions, colors, icon keys,
// and declarative matching rules (packages, files, extensions, folders).

export type SvgVariant = 'default' | 'sandwich' | 'sandwichSquare' | 'sandwichHex' | 'sandwichRounded' | 'cross';

export interface TechDefinition {
  key: string;
  label: string;
  color: string;
  textBgColor: string;
  svgPath: string | null;
  variant: SvgVariant;
  scale: number;
  packages?: string[];
  fileNames?: string[];
  fileExtensions?: string[];
  folderNames?: string[];
}

export const TECH_CATALOG: Record<string, TechDefinition> = {
  // Core Frameworks & Libraries
  react: {
    key: 'react',
    label: 'React',
    color: '#1B84C4',
    textBgColor: '#2196F3',
    svgPath: null, // renders custom 3D ReactAtomIcon
    variant: 'default',
    scale: 1,
    packages: ['react', 'react-dom', 'react-is'],
    fileExtensions: ['jsx'],
    folderNames: ['components'],
  },
  next: {
    key: 'next',
    label: 'Next.js',
    color: '#FFFFFF',
    textBgColor: '#333333',
    svgPath: '/logos/nextjs.svg',
    variant: 'sandwich',
    scale: 0.8,
    packages: ['next'],
    fileNames: ['next.config.js', 'next.config.mjs', 'next.config.ts', 'next-env.d.ts', '.next-env.d.ts'],
    folderNames: ['pages', 'app'],
  },
  vue: {
    key: 'vue',
    label: 'Vue.js',
    color: '#4FC08D',
    textBgColor: '#2E7D32',
    svgPath: '/logos/vue.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['vue', '@vue/runtime-core'],
    fileExtensions: ['vue'],
    fileNames: ['vue.config.js', 'vue.config.ts'],
  },
  nuxt: {
    key: 'nuxt',
    label: 'Nuxt',
    color: '#00DC82',
    textBgColor: '#047857',
    svgPath: '/logos/nuxt.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['nuxt', 'nuxt3', '@nuxt/kit'],
    fileNames: ['nuxt.config.js', 'nuxt.config.ts'],
  },
  svelte: {
    key: 'svelte',
    label: 'Svelte',
    color: '#FF3E00',
    textBgColor: '#C2410C',
    svgPath: '/logos/svelte.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['svelte', '@sveltejs/kit'],
    fileExtensions: ['svelte'],
    fileNames: ['svelte.config.js', 'svelte.config.ts'],
  },
  angular: {
    key: 'angular',
    label: 'Angular',
    color: '#DD0031',
    textBgColor: '#9F1239',
    svgPath: '/logos/angular.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['@angular/core', '@angular/common', '@angular/cli'],
    fileNames: ['angular.json'],
  },
  astro: {
    key: 'astro',
    label: 'Astro',
    color: '#BC52EE',
    textBgColor: '#7E22CE',
    svgPath: '/logos/astro.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['astro'],
    fileExtensions: ['astro'],
    fileNames: ['astro.config.mjs', 'astro.config.ts', 'astro.config.js'],
  },
  solid: {
    key: 'solid',
    label: 'SolidJS',
    color: '#2C4F7C',
    textBgColor: '#1E3A8A',
    svgPath: '/logos/solid.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['solid-js'],
    fileNames: ['solid.config.js', 'solid.config.ts'],
  },
  remix: {
    key: 'remix',
    label: 'Remix',
    color: '#FFFFFF',
    textBgColor: '#18181B',
    svgPath: '/logos/remix.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@remix-run/react', '@remix-run/node', '@remix-run/serve'],
    fileNames: ['remix.config.js'],
  },
  gatsby: {
    key: 'gatsby',
    label: 'Gatsby',
    color: '#663399',
    textBgColor: '#4C1D95',
    svgPath: '/logos/gatsby.svg',
    variant: 'sandwich',
    scale: 0.8,
    packages: ['gatsby'],
    fileNames: ['gatsby-config.js', 'gatsby-config.ts', 'gatsby-node.js'],
  },
  qwik: {
    key: 'qwik',
    label: 'Qwik',
    color: '#AC7EF4',
    textBgColor: '#6D28D9',
    svgPath: '/logos/qwik.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@builder.io/qwik'],
  },
  electron: {
    key: 'electron',
    label: 'Electron',
    color: '#47848F',
    textBgColor: '#0E7490',
    svgPath: '/logos/electron.svg',
    variant: 'sandwich',
    scale: 0.8,
    packages: ['electron'],
    fileNames: ['electron-builder.json', 'electron-builder.yml'],
  },

  // Styling & CSS
  tailwind: {
    key: 'tailwind',
    label: 'Tailwind CSS',
    color: '#06B6D4',
    textBgColor: '#0891B2',
    svgPath: '/logos/tailwind.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['tailwindcss', '@tailwindcss/typography', '@tailwindcss/forms', '@tailwindcss/postcss'],
    fileNames: ['tailwind.config.js', 'tailwind.config.ts', 'tailwind.config.cjs', 'tailwind.config.mjs'],
  },
  styled: {
    key: 'styled',
    label: 'Styled Components',
    color: '#DB7093',
    textBgColor: '#B05070',
    svgPath: '/logos/styled-components.svg',
    variant: 'sandwichRounded',
    scale: 0.6,
    packages: ['styled-components', '@emotion/styled', '@emotion/react'],
  },
  sass: {
    key: 'sass',
    label: 'Sass',
    color: '#CC6699',
    textBgColor: '#9D174D',
    svgPath: '/logos/sass.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['sass', 'node-sass'],
    fileExtensions: ['scss', 'sass'],
  },
  postcss: {
    key: 'postcss',
    label: 'PostCSS',
    color: '#DD3A0A',
    textBgColor: '#991B1B',
    svgPath: '/logos/postcss.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['postcss', 'postcss-cli'],
    fileNames: ['postcss.config.js', 'postcss.config.cjs', 'postcss.config.mjs', '.postcssrc'],
  },
  css: {
    key: 'css',
    label: 'CSS',
    color: '#1572B6',
    textBgColor: '#1D4ED8',
    svgPath: '/logos/css.svg',
    variant: 'sandwichSquare',
    scale: 0.6,
    fileExtensions: ['css'],
    folderNames: ['styles', 'style', 'css'],
  },
  unocss: {
    key: 'unocss',
    label: 'UnoCSS',
    color: '#999999',
    textBgColor: '#333333',
    svgPath: '/logos/unocss.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['unocss'],
    fileNames: ['uno.config.ts', 'uno.config.js'],
  },

  // Runtimes & Core Languages
  typescript: {
    key: 'typescript',
    label: 'TypeScript',
    color: '#3178C6',
    textBgColor: '#245A94',
    svgPath: '/logos/typescript.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    packages: ['typescript'],
    fileExtensions: ['ts', 'd.ts'],
    fileNames: ['tsconfig.json', 'tsconfig.base.json', 'tsconfig.node.json', 'jsconfig.json'],
    folderNames: ['types', 'typings'],
  },
  tsx: {
    key: 'tsx',
    label: 'TypeScript JSX',
    color: '#3178C6',
    textBgColor: '#245A94',
    svgPath: '/logos/tsx.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    fileExtensions: ['tsx'],
  },
  javascript: {
    key: 'javascript',
    label: 'JavaScript',
    color: '#F7DF1E',
    textBgColor: '#B8A103',
    svgPath: '/logos/javascript.svg',
    variant: 'sandwichSquare',
    scale: 0.6,
    fileExtensions: ['js', 'mjs', 'cjs'],
  },
  nodejs: {
    key: 'nodejs',
    label: 'Node.js',
    color: '#5FA04E',
    textBgColor: '#15803D',
    svgPath: '/logos/nodejs.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['@types/node'],
    fileNames: ['.nvmrc', '.node-version', '.tool-versions'],
  },
  bun: {
    key: 'bun',
    label: 'Bun',
    color: '#FBF0DF',
    textBgColor: '#451A03',
    svgPath: '/logos/bun.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['bun-types'],
    fileNames: ['bun.lockb', 'bunfig.toml'],
  },
  deno: {
    key: 'deno',
    label: 'Deno',
    color: '#FFFFFF',
    textBgColor: '#18181B',
    svgPath: '/logos/deno.svg',
    variant: 'sandwich',
    scale: 0.8,
    fileNames: ['deno.json', 'deno.jsonc', 'deno.lock'],
  },

  // Bundlers & Build
  vite: {
    key: 'vite',
    label: 'Vite',
    color: '#646CFF',
    textBgColor: '#4338CA',
    svgPath: '/logos/vite.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['vite'],
    fileNames: ['vite.config.js', 'vite.config.ts', 'vite.config.mjs', 'vite.config.cjs'],
  },
  turborepo: {
    key: 'turborepo',
    label: 'Turborepo',
    color: '#EF4444',
    textBgColor: '#B91C1C',
    svgPath: '/logos/turborepo.svg',
    variant: 'sandwich',
    scale: 0.8,
    packages: ['turbo'],
    fileNames: ['turbo.json'],
  },
  nx: {
    key: 'nx',
    label: 'Nx',
    color: '#143055',
    textBgColor: '#002F6C',
    svgPath: '/logos/nx.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['nx', '@nx/workspace', '@nx/devkit', '@nrwl/workspace'],
    fileNames: ['nx.json', 'project.json', 'workspace.json'],
  },
  changesets: {
    key: 'changesets',
    label: 'Changesets',
    color: '#3B82F6',
    textBgColor: '#1D4ED8',
    svgPath: '/logos/changesets.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@changesets/cli'],
    folderNames: ['.changeset'],
  },
  lerna: {
    key: 'lerna',
    label: 'Lerna',
    color: '#9333EA',
    textBgColor: '#7E22CE',
    svgPath: '/logos/lerna.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['lerna'],
    fileNames: ['lerna.json'],
  },
  webpack: {
    key: 'webpack',
    label: 'Webpack',
    color: '#8DD6F9',
    textBgColor: '#1D4ED8',
    svgPath: '/logos/webpack.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['webpack', 'webpack-cli'],
    fileNames: ['webpack.config.js', 'webpack.config.ts', 'webpack.config.cjs', 'webpack.config.mjs'],
  },
  rollup: {
    key: 'rollup',
    label: 'Rollup',
    color: '#EC4A3F',
    textBgColor: '#B91C1C',
    svgPath: '/logos/rollup.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['rollup'],
    fileNames: ['rollup.config.js', 'rollup.config.ts', 'rollup.config.mjs'],
  },
  esbuild: {
    key: 'esbuild',
    label: 'esbuild',
    color: '#FFCF00',
    textBgColor: '#B45309',
    svgPath: '/logos/esbuild.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['esbuild'],
    fileNames: ['esbuild.config.js', 'esbuild.config.ts'],
  },
  babel: {
    key: 'babel',
    label: 'Babel',
    color: '#F9DC3E',
    textBgColor: '#A16207',
    svgPath: '/logos/babel.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@babel/core', '@babel/cli', 'babel-loader'],
    fileNames: ['babel.config.js', 'babel.config.json', '.babelrc', '.babelrc.json'],
  },
  swc: {
    key: 'swc',
    label: 'SWC',
    color: '#D25A38',
    textBgColor: '#9A3412',
    svgPath: '/logos/swc.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@swc/core', '@swc/cli'],
    fileNames: ['.swcrc'],
  },

  // QA, Testing & Lint
  vitest: {
    key: 'vitest',
    label: 'Vitest',
    color: '#FCC72B',
    textBgColor: '#B45309',
    svgPath: '/logos/vitest.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['vitest'],
    fileNames: ['vitest.config.ts', 'vitest.config.js', 'vitest.config.mjs'],
  },
  jest: {
    key: 'jest',
    label: 'Jest',
    color: '#99425B',
    textBgColor: '#7A2F45',
    svgPath: '/logos/jest.svg',
    variant: 'sandwichRounded',
    scale: 0.6,
    packages: ['jest', 'ts-jest', '@types/jest'],
    fileNames: ['jest.config.js', 'jest.config.ts', 'jest.config.json', 'jest.config.mjs'],
    folderNames: ['test', 'tests', '__tests__', 'spec', 'specs'],
  },
  playwright: {
    key: 'playwright',
    label: 'Playwright',
    color: '#2EAD33',
    textBgColor: '#15803D',
    svgPath: '/logos/playwright.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@playwright/test', 'playwright'],
    fileNames: ['playwright.config.ts', 'playwright.config.js'],
  },
  cypress: {
    key: 'cypress',
    label: 'Cypress',
    color: '#69D3A7',
    textBgColor: '#047857',
    svgPath: '/logos/cypress.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['cypress'],
    fileNames: ['cypress.config.ts', 'cypress.config.js', 'cypress.json'],
    folderNames: ['cypress'],
  },
  eslint: {
    key: 'eslint',
    label: 'ESLint',
    color: '#4B32C3',
    textBgColor: '#3A2699',
    svgPath: '/logos/eslint.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['eslint'],
    fileNames: [
      '.eslintrc',
      '.eslintrc.json',
      '.eslintrc.js',
      '.eslintrc.cjs',
      '.eslintrc.yaml',
      '.eslintrc.yml',
      'eslint.config.js',
      'eslint.config.mjs',
      '.eslintignore',
    ],
  },
  prettier: {
    key: 'prettier',
    label: 'Prettier',
    color: '#F7B93E',
    textBgColor: '#B8860B',
    svgPath: '/logos/prettier.svg',
    variant: 'sandwichRounded',
    scale: 0.6,
    packages: ['prettier'],
    fileNames: [
      '.prettierrc',
      '.prettierrc.json',
      '.prettierrc.js',
      '.prettierrc.cjs',
      '.prettierrc.yaml',
      '.prettierrc.yml',
      'prettier.config.js',
      'prettier.config.mjs',
      '.prettierignore',
    ],
  },
  biome: {
    key: 'biome',
    label: 'Biome',
    color: '#60A5FA',
    textBgColor: '#1D4ED8',
    svgPath: '/logos/biome.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['@biomejs/biome'],
    fileNames: ['biome.json'],
  },
  storybook: {
    key: 'storybook',
    label: 'Storybook',
    color: '#FF4785',
    textBgColor: '#BE185D',
    svgPath: '/logos/storybook.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@storybook/react', '@storybook/nextjs', '@storybook/vue3', 'storybook'],
    folderNames: ['.storybook', 'stories'],
  },

  // Backend, APIs & Databases
  express: {
    key: 'express',
    label: 'Express',
    color: '#FFFFFF',
    textBgColor: '#27272A',
    svgPath: '/logos/express.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['express', '@types/express'],
  },
  fastify: {
    key: 'fastify',
    label: 'Fastify',
    color: '#FFFFFF',
    textBgColor: '#18181B',
    svgPath: '/logos/fastify.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['fastify'],
  },
  nestjs: {
    key: 'nestjs',
    label: 'NestJS',
    color: '#E0234E',
    textBgColor: '#9F1239',
    svgPath: '/logos/nestjs.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@nestjs/core', '@nestjs/common'],
    fileNames: ['nest-cli.json'],
  },
  hono: {
    key: 'hono',
    label: 'Hono',
    color: '#E36002',
    textBgColor: '#C2410C',
    svgPath: '/logos/hono.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['hono'],
  },
  socketio: {
    key: 'socketio',
    label: 'Socket.io',
    color: '#010101',
    textBgColor: '#27272A',
    svgPath: '/logos/socketio.svg',
    variant: 'sandwich',
    scale: 0.8,
    packages: ['socket.io', 'socket.io-client'],
  },
  kafka: {
    key: 'kafka',
    label: 'Apache Kafka',
    color: '#231F20',
    textBgColor: '#000000',
    svgPath: '/logos/kafka.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['kafkajs', '@confluentinc/kafka-javascript', 'node-rdkafka'],
    fileExtensions: ['kafka'],
    fileNames: ['kafka.properties'],
  },
  rabbitmq: {
    key: 'rabbitmq',
    label: 'RabbitMQ',
    color: '#FF6600',
    textBgColor: '#C24E00',
    svgPath: '/logos/rabbitmq.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['amqplib', 'rhea', '@golevelup/nestjs-rabbitmq'],
    fileNames: ['rabbitmq.conf'],
  },
  graphql: {
    key: 'graphql',
    label: 'GraphQL',
    color: '#E10098',
    textBgColor: '#BE185D',
    svgPath: '/logos/graphql.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['graphql', '@apollo/client', 'apollo-server', '@graphql-codegen/cli'],
    fileExtensions: ['graphql', 'gql'],
    fileNames: ['codegen.yml', 'codegen.ts'],
  },
  trpc: {
    key: 'trpc',
    label: 'tRPC',
    color: '#2596BE',
    textBgColor: '#0E7490',
    svgPath: '/logos/trpc.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@trpc/server', '@trpc/client', '@trpc/react-query'],
  },
  swagger: {
    key: 'swagger',
    label: 'OpenAPI / Swagger',
    color: '#85EA2D',
    textBgColor: '#5C9E1A',
    svgPath: '/logos/swagger.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileNames: ['openapi.yaml', 'openapi.json', 'swagger.yaml', 'swagger.json'],
  },
  protobuf: {
    key: 'protobuf',
    label: 'Protobuf',
    color: '#4285F4',
    textBgColor: '#1D4ED8',
    svgPath: '/logos/protobuf.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileExtensions: ['proto'],
    fileNames: ['buf.yaml', 'buf.gen.yaml', 'buf.lock'],
    packages: ['@grpc/grpc-js', 'google-protobuf', '@bufbuild/protobuf'],
  },
  prisma: {
    key: 'prisma',
    label: 'Prisma',
    color: '#2D3748',
    textBgColor: '#1E293B',
    svgPath: '/logos/prisma.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['prisma', '@prisma/client'],
    fileExtensions: ['prisma'],
    fileNames: ['schema.prisma'],
    folderNames: ['prisma'],
  },
  drizzle: {
    key: 'drizzle',
    label: 'Drizzle ORM',
    color: '#C5F74F',
    textBgColor: '#4D7C0F',
    svgPath: '/logos/drizzle.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['drizzle-orm', 'drizzle-kit'],
    fileNames: ['drizzle.config.ts', 'drizzle.config.js'],
  },
  kysely: {
    key: 'kysely',
    label: 'Kysely',
    color: '#2563EB',
    textBgColor: '#1D4ED8',
    svgPath: '/logos/kysely.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['kysely', 'kysely-codegen'],
    fileNames: ['kysely.config.ts', 'kysely.config.js'],
  },
  typeorm: {
    key: 'typeorm',
    label: 'TypeORM',
    color: '#E83528',
    textBgColor: '#991B1B',
    svgPath: '/logos/typeorm.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['typeorm', '@mikro-orm/core'],
    fileNames: ['ormconfig.json', 'ormconfig.ts', 'ormconfig.js', 'mikro-orm.config.ts', 'mikro-orm.config.js'],
  },
  knex: {
    key: 'knex',
    label: 'Knex',
    color: '#E16422',
    textBgColor: '#B44910',
    svgPath: '/logos/knex.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['knex'],
    fileNames: ['knexfile.js', 'knexfile.ts', 'knexfile.cjs'],
  },
  postgres: {
    key: 'postgres',
    label: 'PostgreSQL',
    color: '#4169E1',
    textBgColor: '#1D4ED8',
    svgPath: '/logos/postgres.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['pg', 'postgres'],
  },
  mongodb: {
    key: 'mongodb',
    label: 'MongoDB',
    color: '#47A248',
    textBgColor: '#15803D',
    svgPath: '/logos/mongodb.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['mongodb', 'mongoose'],
  },
  redis: {
    key: 'redis',
    label: 'Redis',
    color: '#DC382D',
    textBgColor: '#991B1B',
    svgPath: '/logos/redis.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['redis', 'ioredis'],
  },
  sqlite: {
    key: 'sqlite',
    label: 'SQLite',
    color: '#003B57',
    textBgColor: '#075985',
    svgPath: '/logos/sqlite.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['sqlite3', 'better-sqlite3'],
    fileExtensions: ['sqlite', 'db'],
  },
  supabase: {
    key: 'supabase',
    label: 'Supabase',
    color: '#3ECF8E',
    textBgColor: '#047857',
    svgPath: '/logos/supabase.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@supabase/supabase-js'],
    fileNames: ['supabase/config.toml'],
    folderNames: ['supabase'],
  },

  // Auth, Security & Smart Contracts
  authjs: {
    key: 'authjs',
    label: 'Auth.js / NextAuth',
    color: '#000000',
    textBgColor: '#18181B',
    svgPath: '/logos/authjs.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['next-auth', '@auth/core', '@auth/prisma-adapter', '@auth/drizzle-adapter'],
    fileNames: ['auth.config.ts', 'auth.config.js'],
  },
  clerk: {
    key: 'clerk',
    label: 'Clerk',
    color: '#6C47FF',
    textBgColor: '#4F2BE2',
    svgPath: '/logos/clerk.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@clerk/nextjs', '@clerk/clerk-react', '@clerk/backend', '@clerk/themes'],
  },
  solidity: {
    key: 'solidity',
    label: 'Solidity & Smart Contracts',
    color: '#363636',
    textBgColor: '#1F1F1F',
    svgPath: '/logos/solidity.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['hardhat', '@nomicfoundation/hardhat-toolbox', 'ethers', 'viem', 'wagmi', '@openzeppelin/contracts'],
    fileExtensions: ['sol'],
    fileNames: ['hardhat.config.ts', 'hardhat.config.js', 'foundry.toml', 'truffle-config.js'],
    folderNames: ['contracts'],
  },
  snyk: {
    key: 'snyk',
    label: 'Snyk Security',
    color: '#4C5464',
    textBgColor: '#2C3444',
    svgPath: '/logos/snyk.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['snyk'],
    fileNames: ['.snyk'],
  },
  resend: {
    key: 'resend',
    label: 'Resend',
    color: '#000000',
    textBgColor: '#171717',
    svgPath: '/logos/resend.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['resend', '@react-email/components'],
  },

  // Headless CMS & Content Platforms
  sanity: {
    key: 'sanity',
    label: 'Sanity CMS',
    color: '#F03E2F',
    textBgColor: '#C92A2A',
    svgPath: '/logos/sanity.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@sanity/client', 'sanity', '@sanity/image-url', 'next-sanity'],
    fileNames: ['sanity.config.ts', 'sanity.config.js', 'sanity.cli.ts', 'sanity.cli.js'],
  },
  payload: {
    key: 'payload',
    label: 'Payload CMS',
    color: '#171717',
    textBgColor: '#000000',
    svgPath: '/logos/payload.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: [
      'payload',
      '@payloadcms/next',
      '@payloadcms/richtext-lexical',
      '@payloadcms/db-postgres',
      '@payloadcms/db-mongodb',
    ],
    fileNames: ['payload.config.ts', 'payload.config.js'],
  },
  strapi: {
    key: 'strapi',
    label: 'Strapi',
    color: '#4945FF',
    textBgColor: '#271FE0',
    svgPath: '/logos/strapi.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@strapi/strapi', '@strapi/core', '@strapi/plugin-users-permissions'],
    folderNames: ['strapi'],
  },
  contentful: {
    key: 'contentful',
    label: 'Contentful',
    color: '#2478CC',
    textBgColor: '#155390',
    svgPath: '/logos/contentful.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['contentful', 'contentful-management'],
  },

  // Search Engines & Vector Databases (Tier 10)
  elasticsearch: {
    key: 'elasticsearch',
    label: 'Elasticsearch',
    color: '#005571',
    textBgColor: '#003444',
    svgPath: '/logos/elasticsearch.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['@elastic/elasticsearch', '@opensearch-project/opensearch'],
    fileNames: ['elasticsearch.yml', 'opensearch.yml'],
  },
  meilisearch: {
    key: 'meilisearch',
    label: 'Meilisearch',
    color: '#FF499E',
    textBgColor: '#D61F74',
    svgPath: '/logos/meilisearch.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['meilisearch', '@meilisearch/instant-meilisearch'],
    fileNames: ['meilisearch.toml'],
  },
  pinecone: {
    key: 'pinecone',
    label: 'Pinecone Vector DB',
    color: '#1C1917',
    textBgColor: '#000000',
    svgPath: '/logos/pinecone.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@pinecone-database/pinecone'],
  },
  chroma: {
    key: 'chroma',
    label: 'ChromaDB & Vector Stores',
    color: '#FF694B',
    textBgColor: '#D84323',
    svgPath: '/logos/chroma.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['chromadb', '@qdrant/js-client-rest', '@qdrant/client-js', 'weaviate-ts-client'],
  },

  // State Management
  redux: {
    key: 'redux',
    label: 'Redux',
    color: '#764ABC',
    textBgColor: '#5B21B6',
    svgPath: '/logos/redux.svg',
    variant: 'sandwich',
    scale: 0.8,
    packages: ['redux', '@reduxjs/toolkit', 'react-redux'],
  },
  mobx: {
    key: 'mobx',
    label: 'MobX',
    color: '#FF9955',
    textBgColor: '#D65500',
    svgPath: '/logos/mobx.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['mobx', 'mobx-react', 'mobx-react-lite', 'mobx-state-tree'],
  },
  zustand: {
    key: 'zustand',
    label: 'Zustand',
    color: '#443E38',
    textBgColor: '#2D2824',
    svgPath: '/logos/zustand.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['zustand'],
  },
  tanstack: {
    key: 'tanstack',
    label: 'TanStack Query',
    color: '#FF4154',
    textBgColor: '#BE123C',
    svgPath: '/logos/tanstack.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@tanstack/react-query', '@tanstack/react-table'],
  },

  // DevOps & Cloud
  docker: {
    key: 'docker',
    label: 'Docker',
    color: '#2496ED',
    textBgColor: '#0369A1',
    svgPath: '/logos/docker.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileNames: [
      'Dockerfile',
      'docker-compose.yml',
      'docker-compose.yaml',
      'compose.yaml',
      'compose.yml',
      '.dockerignore',
    ],
  },
  github: {
    key: 'github',
    label: 'GitHub',
    color: '#FFFFFF',
    textBgColor: '#18181B',
    svgPath: '/logos/github.svg',
    variant: 'sandwich',
    scale: 0.8,
    folderNames: ['.github'],
    fileNames: ['.gitignore', '.gitattributes'],
  },
  gitlab: {
    key: 'gitlab',
    label: 'GitLab',
    color: '#FC6D26',
    textBgColor: '#E24329',
    svgPath: '/logos/gitlab.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileNames: ['.gitlab-ci.yml'],
    folderNames: ['.gitlab'],
  },
  jenkins: {
    key: 'jenkins',
    label: 'Jenkins',
    color: '#D24939',
    textBgColor: '#A42A1D',
    svgPath: '/logos/jenkins.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileNames: ['Jenkinsfile', 'jenkinsfile'],
  },
  vercel: {
    key: 'vercel',
    label: 'Vercel',
    color: '#FFFFFF',
    textBgColor: '#18181B',
    svgPath: '/logos/vercel.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileNames: ['vercel.json'],
  },
  netlify: {
    key: 'netlify',
    label: 'Netlify',
    color: '#00C7B7',
    textBgColor: '#0F766E',
    svgPath: '/logos/netlify.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileNames: ['netlify.toml'],
  },

  // Other Languages & Formats
  python: {
    key: 'python',
    label: 'Python',
    color: '#3776AB',
    textBgColor: '#1E3A8A',
    svgPath: '/logos/python.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileExtensions: ['py', 'pyw', 'ipynb'],
    fileNames: ['requirements.txt', 'pyproject.toml', 'Pipfile'],
  },
  django: {
    key: 'django',
    label: 'Django',
    color: '#092E20',
    textBgColor: '#041D14',
    svgPath: '/logos/django.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileNames: ['manage.py', 'settings.py', 'urls.py', 'wsgi.py', 'asgi.py'],
  },
  fastapi: {
    key: 'fastapi',
    label: 'FastAPI',
    color: '#009688',
    textBgColor: '#00695C',
    svgPath: '/logos/fastapi.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['fastapi', '@types/fastapi'],
  },
  rust: {
    key: 'rust',
    label: 'Rust',
    color: '#CE412B',
    textBgColor: '#991B1B',
    svgPath: '/logos/rust.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileExtensions: ['rs'],
    fileNames: ['Cargo.toml', 'Cargo.lock'],
  },
  go: {
    key: 'go',
    label: 'Go',
    color: '#00ADD8',
    textBgColor: '#0369A1',
    svgPath: '/logos/go.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileExtensions: ['go'],
    fileNames: ['go.mod', 'go.sum'],
  },
  markdown: {
    key: 'markdown',
    label: 'Markdown',
    color: '#4B5563',
    textBgColor: '#374151',
    svgPath: '/logos/document.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileExtensions: ['md', 'mdx', 'markdown'],
  },
  document: {
    key: 'document',
    label: 'Document',
    color: '#4B5563',
    textBgColor: '#374151',
    svgPath: '/logos/document.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileExtensions: ['txt', 'rtf', 'pdf', 'doc', 'docx'],
  },
  html: {
    key: 'html',
    label: 'HTML5',
    color: '#E34F26',
    textBgColor: '#C2410C',
    svgPath: '/logos/html.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    fileExtensions: ['html', 'htm'],
  },
  yaml: {
    key: 'yaml',
    label: 'YAML',
    color: '#CB171E',
    textBgColor: '#991B1B',
    svgPath: '/logos/yaml.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileExtensions: ['yaml', 'yml'],
  },
  three: {
    key: 'three',
    label: 'Three.js',
    color: '#049EF4',
    textBgColor: '#1B6CA8',
    svgPath: '/logos/threejs.svg',
    variant: 'cross',
    scale: 0.8,
    packages: ['three', '@types/three', '@react-three/fiber', '@react-three/drei'],
  },

  // UI & Design Systems
  radixui: {
    key: 'radixui',
    label: 'Radix UI',
    color: '#161618',
    textBgColor: '#000000',
    svgPath: '/logos/radixui.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: [
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-slot',
      '@radix-ui/react-popover',
      '@radix-ui/react-tooltip',
      '@radix-ui/themes',
    ],
  },
  shadcnui: {
    key: 'shadcnui',
    label: 'shadcn/ui',
    color: '#000000',
    textBgColor: '#18181B',
    svgPath: '/logos/shadcnui.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileNames: ['components.json'],
  },
  mui: {
    key: 'mui',
    label: 'Material UI',
    color: '#007FFF',
    textBgColor: '#0059B2',
    svgPath: '/logos/mui.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@mui/material', '@mui/icons-material', '@mui/system'],
  },
  chakraui: {
    key: 'chakraui',
    label: 'Chakra UI',
    color: '#319795',
    textBgColor: '#234E52',
    svgPath: '/logos/chakraui.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@chakra-ui/react', '@chakra-ui/core'],
  },
  antdesign: {
    key: 'antdesign',
    label: 'Ant Design',
    color: '#0170FE',
    textBgColor: '#0958D9',
    svgPath: '/logos/antdesign.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['antd', '@ant-design/icons'],
  },
  lucide: {
    key: 'lucide',
    label: 'Lucide Icons',
    color: '#F56565',
    textBgColor: '#9B2C2C',
    svgPath: '/logos/lucide.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['lucide-react', 'lucide-vue-next', 'lucide-svelte'],
  },
  fontawesome: {
    key: 'fontawesome',
    label: 'FontAwesome',
    color: '#528DD7',
    textBgColor: '#2B6CB0',
    svgPath: '/logos/fontawesome.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: [
      '@fortawesome/fontawesome-svg-core',
      '@fortawesome/free-solid-svg-icons',
      '@fortawesome/react-fontawesome',
    ],
  },

  // Cloud & DevOps
  aws: {
    key: 'aws',
    label: 'AWS',
    color: '#FF9900',
    textBgColor: '#232F3E',
    svgPath: '/logos/aws.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['aws-sdk', '@aws-sdk/client-s3'],
  },
  googlecloud: {
    key: 'googlecloud',
    label: 'Google Cloud',
    color: '#4285F4',
    textBgColor: '#1A73E8',
    svgPath: '/logos/googlecloud.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@google-cloud/storage', '@google-cloud/firestore'],
  },
  cloudflare: {
    key: 'cloudflare',
    label: 'Cloudflare',
    color: '#F38020',
    textBgColor: '#D97706',
    svgPath: '/logos/cloudflare.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileNames: ['wrangler.toml', 'wrangler.json', 'wrangler.jsonc'],
    packages: ['wrangler'],
  },
  kubernetes: {
    key: 'kubernetes',
    label: 'Kubernetes',
    color: '#326CE5',
    textBgColor: '#1D4ED8',
    svgPath: '/logos/kubernetes.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileNames: [
      'k8s.yaml',
      'k8s.yml',
      'Chart.yaml',
      'Chart.lock',
      'values.yaml',
      'kustomization.yaml',
      'kustomization.yml',
    ],
    folderNames: ['k8s', 'kubernetes', 'helm'],
  },
  terraform: {
    key: 'terraform',
    label: 'Terraform',
    color: '#844FBA',
    textBgColor: '#5B21B6',
    svgPath: '/logos/terraform.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileExtensions: ['tf', 'tfvars'],
    fileNames: ['terraform.tfstate', 'terraform.tfstate.backup', '.terraform.lock.hcl'],
    folderNames: ['terraform', 'iac'],
  },
  sentry: {
    key: 'sentry',
    label: 'Sentry',
    color: '#362D59',
    textBgColor: '#1A1528',
    svgPath: '/logos/sentry.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@sentry/nextjs', '@sentry/node', '@sentry/react', '@sentry/browser'],
    fileNames: [
      'sentry.client.config.ts',
      'sentry.client.config.js',
      'sentry.server.config.ts',
      'sentry.server.config.js',
      'sentry.edge.config.ts',
      'sentry.edge.config.js',
      'sentry.properties',
    ],
  },
  posthog: {
    key: 'posthog',
    label: 'PostHog',
    color: '#1D1F20',
    textBgColor: '#FF5722',
    svgPath: '/logos/posthog.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['posthog-js', 'posthog-node'],
  },
  datadog: {
    key: 'datadog',
    label: 'Datadog',
    color: '#632CA6',
    textBgColor: '#4C1D95',
    svgPath: '/logos/datadog.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['dd-trace'],
  },
  opentelemetry: {
    key: 'opentelemetry',
    label: 'OpenTelemetry',
    color: '#425CC7',
    textBgColor: '#2B3E8C',
    svgPath: '/logos/opentelemetry.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: [
      '@opentelemetry/api',
      '@opentelemetry/sdk-node',
      '@opentelemetry/resources',
      '@opentelemetry/sdk-trace-base',
    ],
    fileNames: ['otel-collector-config.yaml', 'otel-collector.yaml', 'otel.config.ts'],
  },
  prometheus: {
    key: 'prometheus',
    label: 'Prometheus',
    color: '#E6522C',
    textBgColor: '#BF360C',
    svgPath: '/logos/prometheus.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['prom-client'],
    fileNames: ['prometheus.yml', 'prometheus.yaml'],
  },
  pino: {
    key: 'pino',
    label: 'Pino Logger',
    color: '#688241',
    textBgColor: '#4D632B',
    svgPath: '/logos/pino.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['pino', 'pino-pretty', 'pino-http', 'winston'],
  },
  sst: {
    key: 'sst',
    label: 'SST / Ion',
    color: '#E27152',
    textBgColor: '#C04E30',
    svgPath: '/logos/sst.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['sst'],
    fileNames: ['sst.config.ts', 'sst.config.js'],
  },
  serverless: {
    key: 'serverless',
    label: 'Serverless Framework',
    color: '#FD5750',
    textBgColor: '#D8322B',
    svgPath: '/logos/serverless.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['serverless'],
    fileNames: ['serverless.yml', 'serverless.yaml', 'serverless.ts', 'serverless.js'],
  },
  awscdk: {
    key: 'awscdk',
    label: 'AWS CDK',
    color: '#CC2264',
    textBgColor: '#991448',
    svgPath: '/logos/awscdk.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['aws-cdk-lib', 'aws-cdk'],
    fileNames: ['cdk.json', 'cdk.context.json'],
  },

  // Background Queues, Durable Execution & Payments (Tier 13)
  bullmq: {
    key: 'bullmq',
    label: 'BullMQ',
    color: '#9B2C2C',
    textBgColor: '#742A2A',
    svgPath: '/logos/bullmq.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['bullmq', 'bull', '@nestjs/bullmq', '@nestjs/bull'],
  },
  temporal: {
    key: 'temporal',
    label: 'Temporal Workflows',
    color: '#111827',
    textBgColor: '#000000',
    svgPath: '/logos/temporal.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['@temporalio/workflow', '@temporalio/activity', '@temporalio/client', '@temporalio/worker'],
    fileNames: ['temporal.yaml', 'temporal.yml'],
  },
  inngest: {
    key: 'inngest',
    label: 'Inngest',
    color: '#2563EB',
    textBgColor: '#1E40AF',
    svgPath: '/logos/inngest.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['inngest', '@inngest/middleware-encryption'],
    fileNames: ['inngest.config.ts', 'inngest.config.js'],
  },
  triggerdev: {
    key: 'triggerdev',
    label: 'Trigger.dev',
    color: '#A855F7',
    textBgColor: '#7E22CE',
    svgPath: '/logos/triggerdev.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@trigger.dev/sdk', '@trigger.dev/core'],
    fileNames: ['trigger.config.ts', 'trigger.config.js'],
  },
  stripe: {
    key: 'stripe',
    label: 'Stripe',
    color: '#635BFF',
    textBgColor: '#4F46E5',
    svgPath: '/logos/stripe.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['stripe', '@stripe/stripe-js', '@stripe/react-stripe-js'],
  },

  // Core JavaScript Utilities & CLI Engines (Tier 14)
  lodash: {
    key: 'lodash',
    label: 'Lodash',
    color: '#3578E5',
    textBgColor: '#1854B4',
    svgPath: '/logos/lodash.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['lodash', 'lodash-es', 'underscore'],
  },
  dotenv: {
    key: 'dotenv',
    label: 'Dotenv',
    color: '#ECD53F',
    textBgColor: '#C4AD1A',
    svgPath: '/logos/dotenv.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['dotenv', 'dotenv-expand'],
    fileNames: ['.env', '.env.example', '.env.local', '.env.development', '.env.production'],
  },
  chalk: {
    key: 'chalk',
    label: 'Chalk Terminal',
    color: '#E05D44',
    textBgColor: '#C0392B',
    svgPath: '/logos/chalk.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['chalk', 'colorette', 'kleur', 'picocolors', 'colors'],
  },
  commander: {
    key: 'commander',
    label: 'Commander & CLI',
    color: '#5976BA',
    textBgColor: '#3B5288',
    svgPath: '/logos/commander.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['commander', 'yargs', 'yargs-parser', 'minimist', 'inquirer'],
  },
  moment: {
    key: 'moment',
    label: 'Moment & Date Utils',
    color: '#1C888A',
    textBgColor: '#105B5C',
    svgPath: '/logos/moment.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['moment', 'date-fns', 'dayjs', 'luxon'],
  },
  uuid: {
    key: 'uuid',
    label: 'UUID & Identifiers',
    color: '#845EC2',
    textBgColor: '#5A398C',
    svgPath: '/logos/uuid.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['uuid', 'nanoid'],
  },
  semver: {
    key: 'semver',
    label: 'SemVer',
    color: '#C3322B',
    textBgColor: '#961A14',
    svgPath: '/logos/semver.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['semver'],
  },
  cheerio: {
    key: 'cheerio',
    label: 'Cheerio',
    color: '#E88C1F',
    textBgColor: '#B86500',
    svgPath: '/logos/cheerio.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['cheerio'],
  },
  chokidar: {
    key: 'chokidar',
    label: 'Chokidar Watcher',
    color: '#2E86AB',
    textBgColor: '#1B5B75',
    svgPath: '/logos/chokidar.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['chokidar'],
  },
  ajv: {
    key: 'ajv',
    label: 'Ajv JSON Schema',
    color: '#23C4F8',
    textBgColor: '#0D8EB9',
    svgPath: '/logos/ajv.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['ajv', 'ajv-formats', 'ajv-keywords'],
  },
  terser: {
    key: 'terser',
    label: 'Terser Minifier',
    color: '#F28330',
    textBgColor: '#B85712',
    svgPath: '/logos/terser.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['terser', 'terser-webpack-plugin', 'uglify-js'],
    fileNames: ['terser.config.js', 'terser.config.json', '.terserrc'],
  },
  acorn: {
    key: 'acorn',
    label: 'Acorn Parser',
    color: '#9B59B6',
    textBgColor: '#6C3483',
    svgPath: '/logos/acorn.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['acorn', 'acorn-walk', 'acorn-jsx'],
  },
  json5: {
    key: 'json5',
    label: 'JSON5',
    color: '#323330',
    textBgColor: '#1F201E',
    svgPath: '/logos/json5.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['json5'],
    fileExtensions: ['json5'],
  },
  nginx: {
    key: 'nginx',
    label: 'NGINX',
    color: '#009639',
    textBgColor: '#047857',
    svgPath: '/logos/nginx.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileNames: ['nginx.conf'],
  },

  // Mobile & Native
  tauri: {
    key: 'tauri',
    label: 'Tauri',
    color: '#FFC131',
    textBgColor: '#24C8DB',
    svgPath: '/logos/tauri.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileNames: ['tauri.conf.json'],
    folderNames: ['src-tauri'],
  },
  expo: {
    key: 'expo',
    label: 'Expo',
    color: '#000020',
    textBgColor: '#4630EB',
    svgPath: '/logos/expo.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['expo', 'expo-status-bar'],
    fileNames: ['app.json', 'app.config.js', 'app.config.ts'],
  },
  reactnative: {
    key: 'reactnative',
    label: 'React Native',
    color: '#61DAFB',
    textBgColor: '#087EA4',
    svgPath: '/logos/reactnative.svg',
    variant: 'sandwichRounded',
    scale: 0.9,
    packages: ['react-native', '@react-native/core', '@react-native-community/cli'],
    fileNames: ['metro.config.js', 'metro.config.ts', 'react-native.config.js', 'react-native.config.ts'],
  },
  flutter: {
    key: 'flutter',
    label: 'Flutter',
    color: '#02569B',
    textBgColor: '#0175C2',
    svgPath: '/logos/flutter.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileNames: ['pubspec.yaml', 'pubspec.lock', 'analysis_options.yaml'],
  },
  capacitor: {
    key: 'capacitor',
    label: 'Capacitor',
    color: '#119EFF',
    textBgColor: '#0066CC',
    svgPath: '/logos/capacitor.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@capacitor/core', '@capacitor/cli'],
    fileNames: ['capacitor.config.ts', 'capacitor.config.json'],
  },

  // Utilities, Validation & State
  zod: {
    key: 'zod',
    label: 'Zod',
    color: '#3E67B1',
    textBgColor: '#1D4ED8',
    svgPath: '/logos/zod.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['zod'],
  },
  pinia: {
    key: 'pinia',
    label: 'Pinia',
    color: '#FFE56C',
    textBgColor: '#2E7D32',
    svgPath: '/logos/pinia.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['pinia'],
  },
  axios: {
    key: 'axios',
    label: 'Axios',
    color: '#5A29E4',
    textBgColor: '#4C1D95',
    svgPath: '/logos/axios.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['axios'],
  },
  rxjs: {
    key: 'rxjs',
    label: 'RxJS',
    color: '#B7178C',
    textBgColor: '#991B1B',
    svgPath: '/logos/rxjs.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['rxjs'],
  },
  firebase: {
    key: 'firebase',
    label: 'Firebase',
    color: '#FFCA28',
    textBgColor: '#F57C00',
    svgPath: '/logos/firebase.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['firebase', 'firebase-admin'],
    fileNames: ['firebase.json'],
  },
  mysql: {
    key: 'mysql',
    label: 'MySQL',
    color: '#4479A1',
    textBgColor: '#00546B',
    svgPath: '/logos/mysql.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['mysql', 'mysql2'],
  },
  mariadb: {
    key: 'mariadb',
    label: 'MariaDB',
    color: '#003545',
    textBgColor: '#00212B',
    svgPath: '/logos/mariadb.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['mariadb'],
  },

  // AI & ML
  openai: {
    key: 'openai',
    label: 'OpenAI',
    color: '#10A37F',
    textBgColor: '#412991',
    svgPath: '/logos/openai.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['openai'],
  },
  huggingface: {
    key: 'huggingface',
    label: 'Hugging Face',
    color: '#FFD21E',
    textBgColor: '#E5B800',
    svgPath: '/logos/huggingface.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['@huggingface/inference'],
  },
  langchain: {
    key: 'langchain',
    label: 'LangChain',
    color: '#1C3C3C',
    textBgColor: '#00A67E',
    svgPath: '/logos/langchain.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['langchain', '@langchain/core', '@langchain/community', '@langchain/openai', 'llamaindex'],
  },
  ollama: {
    key: 'ollama',
    label: 'Ollama',
    color: '#1E293B',
    textBgColor: '#0F172A',
    svgPath: '/logos/ollama.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileNames: ['Modelfile'],
  },
  jupyter: {
    key: 'jupyter',
    label: 'Jupyter',
    color: '#F37626',
    textBgColor: '#C45209',
    svgPath: '/logos/jupyter.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileExtensions: ['ipynb'],
  },

  // Additional Languages & Assets
  c: {
    key: 'c',
    label: 'C',
    color: '#A8B9CC',
    textBgColor: '#5C6B7D',
    svgPath: '/logos/c.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileExtensions: ['c', 'h'],
  },
  cpp: {
    key: 'cpp',
    label: 'C++',
    color: '#00599C',
    textBgColor: '#004482',
    svgPath: '/logos/cpp.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileExtensions: ['cpp', 'cxx', 'cc', 'hpp'],
  },
  csharp: {
    key: 'csharp',
    label: 'C#',
    color: '#239120',
    textBgColor: '#176B14',
    svgPath: '/logos/csharp.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileExtensions: ['cs'],
  },
  dotnet: {
    key: 'dotnet',
    label: '.NET',
    color: '#512BD4',
    textBgColor: '#381E96',
    svgPath: '/logos/dotnet.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileExtensions: ['csproj', 'fsproj', 'sln', 'vbproj', 'razor'],
    fileNames: [
      'global.json',
      'appsettings.json',
      'appsettings.development.json',
      'appsettings.production.json',
      'directory.build.props',
      'directory.build.targets',
      'directory.packages.props',
    ],
  },
  java: {
    key: 'java',
    label: 'Java',
    color: '#ED8B00',
    textBgColor: '#B86B00',
    svgPath: '/logos/java.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileExtensions: ['java', 'jar'],
    fileNames: ['pom.xml', 'build.gradle'],
  },
  spring: {
    key: 'spring',
    label: 'Spring Boot',
    color: '#6DB33F',
    textBgColor: '#478A22',
    svgPath: '/logos/spring.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileNames: [
      'application.properties',
      'application.yml',
      'application.yaml',
      'bootstrap.yml',
      'bootstrap.yaml',
      'application-dev.properties',
      'application-prod.properties',
      'application-dev.yml',
      'application-prod.yml',
    ],
  },
  kotlin: {
    key: 'kotlin',
    label: 'Kotlin',
    color: '#7F52FF',
    textBgColor: '#5B21B6',
    svgPath: '/logos/kotlin.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileExtensions: ['kt', 'kts'],
  },
  swift: {
    key: 'swift',
    label: 'Swift',
    color: '#F05138',
    textBgColor: '#B91C1C',
    svgPath: '/logos/swift.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileExtensions: ['swift'],
    fileNames: ['Package.swift'],
  },
  dart: {
    key: 'dart',
    label: 'Dart',
    color: '#0175C2',
    textBgColor: '#005691',
    svgPath: '/logos/dart.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileExtensions: ['dart'],
  },
  php: {
    key: 'php',
    label: 'PHP',
    color: '#777BB4',
    textBgColor: '#4F5B93',
    svgPath: '/logos/php.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileExtensions: ['php'],
    fileNames: ['composer.json', 'composer.lock'],
  },
  laravel: {
    key: 'laravel',
    label: 'Laravel',
    color: '#FF2D20',
    textBgColor: '#C51C12',
    svgPath: '/logos/laravel.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileNames: ['artisan', 'server.php'],
  },
  ruby: {
    key: 'ruby',
    label: 'Ruby',
    color: '#CC342D',
    textBgColor: '#991B1B',
    svgPath: '/logos/ruby.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileExtensions: ['rb'],
    fileNames: ['Gemfile', 'Gemfile.lock'],
  },
  rails: {
    key: 'rails',
    label: 'Ruby on Rails',
    color: '#CC0000',
    textBgColor: '#8B0000',
    svgPath: '/logos/rails.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    fileNames: [
      'routes.rb',
      'database.yml',
      'application.rb',
      'puma.rb',
      'seeds.rb',
      'cable.yml',
      'storage.yml',
      'rakefile',
    ],
  },
  lua: {
    key: 'lua',
    label: 'Lua',
    color: '#000080',
    textBgColor: '#000055',
    svgPath: '/logos/lua.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileExtensions: ['lua'],
  },
  bash: {
    key: 'bash',
    label: 'Shell Script',
    color: '#4EAA25',
    textBgColor: '#2D6A14',
    svgPath: '/logos/bash.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    fileExtensions: ['sh', 'bash', 'zsh'],
  },
  svg: {
    key: 'svg',
    label: 'SVG Vector',
    color: '#FFB13B',
    textBgColor: '#B45309',
    svgPath: '/logos/svg.svg',
    variant: 'sandwichSquare',
    scale: 0.6,
    fileExtensions: ['svg'],
  },
  font: {
    key: 'font',
    label: 'Font',
    color: '#4285F4',
    textBgColor: '#1D4ED8',
    svgPath: '/logos/font.svg',
    variant: 'sandwichRounded',
    scale: 0.6,
    fileExtensions: ['ttf', 'woff', 'woff2', 'otf', 'eot'],
    folderNames: ['fonts'],
  },
  image: {
    key: 'image',
    label: 'Image',
    color: '#10B981',
    textBgColor: '#059669',
    svgPath: '/logos/image.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileExtensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'avif', 'bmp'],
    folderNames: ['images', 'imgs', 'pictures'],
  },

  // Tier 16 - Top Modern Systems & Functional Languages
  scala: {
    key: 'scala',
    label: 'Scala',
    color: '#DC322F',
    textBgColor: '#9A2220',
    svgPath: '/logos/scala.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    packages: ['scala'],
    fileExtensions: ['scala', 'sc', 'sbt'],
    fileNames: ['build.sbt'],
  },
  elixir: {
    key: 'elixir',
    label: 'Elixir',
    color: '#4E2A8E',
    textBgColor: '#331B5D',
    svgPath: '/logos/elixir.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    packages: ['elixir'],
    fileExtensions: ['ex', 'exs'],
    fileNames: ['mix.exs', 'mix.lock'],
  },
  haskell: {
    key: 'haskell',
    label: 'Haskell',
    color: '#5D4F85',
    textBgColor: '#3B3254',
    svgPath: '/logos/haskell.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    packages: ['haskell'],
    fileExtensions: ['hs', 'lhs'],
    fileNames: ['cabal.project', 'stack.yaml'],
  },
  clojure: {
    key: 'clojure',
    label: 'Clojure',
    color: '#5881D8',
    textBgColor: '#3A5899',
    svgPath: '/logos/clojure.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    packages: ['clojure'],
    fileExtensions: ['clj', 'cljs', 'cljc', 'edn'],
    fileNames: ['project.clj', 'deps.edn'],
  },
  zig: {
    key: 'zig',
    label: 'Zig',
    color: '#F7A41D',
    textBgColor: '#AD7314',
    svgPath: '/logos/zig.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    packages: ['zig'],
    fileExtensions: ['zig', 'zon'],
    fileNames: ['build.zig', 'build.zig.zon'],
  },
  julia: {
    key: 'julia',
    label: 'Julia',
    color: '#9558B2',
    textBgColor: '#683D7C',
    svgPath: '/logos/julia.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    packages: ['julia'],
    fileExtensions: ['jl'],
    fileNames: ['Project.toml', 'Manifest.toml'],
  },
  r: {
    key: 'r',
    label: 'R',
    color: '#276DC3',
    textBgColor: '#1A4A85',
    svgPath: '/logos/r.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    packages: ['r'],
    fileExtensions: ['r', 'rmd'],
    fileNames: ['DESCRIPTION', 'NAMESPACE', '.Rprofile'],
  },
  nix: {
    key: 'nix',
    label: 'Nix',
    color: '#5277C3',
    textBgColor: '#36518A',
    svgPath: '/logos/nix.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    packages: ['nix'],
    fileExtensions: ['nix'],
    fileNames: ['flake.nix', 'flake.lock', 'default.nix', 'shell.nix'],
  },
  erlang: {
    key: 'erlang',
    label: 'Erlang',
    color: '#A90533',
    textBgColor: '#6E0321',
    svgPath: '/logos/erlang.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    packages: ['erlang'],
    fileExtensions: ['erl', 'hrl'],
    fileNames: ['rebar.config', 'rebar.lock'],
  },
  ocaml: {
    key: 'ocaml',
    label: 'OCaml',
    color: '#EC6813',
    textBgColor: '#9E450D',
    svgPath: '/logos/ocaml.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    packages: ['ocaml'],
    fileExtensions: ['ml', 'mli'],
    fileNames: ['dune', 'dune-project'],
  },
  perl: {
    key: 'perl',
    label: 'Perl',
    color: '#39457E',
    textBgColor: '#262E54',
    svgPath: '/logos/perl.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    packages: ['perl'],
    fileExtensions: ['pl', 'pm', 't'],
    fileNames: ['cpanfile', 'Makefile.PL', 'Build.PL'],
  },
  groovy: {
    key: 'groovy',
    label: 'Groovy',
    color: '#4298B8',
    textBgColor: '#2B647A',
    svgPath: '/logos/groovy.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    packages: ['groovy'],
    fileExtensions: ['groovy', 'gvy'],
  },

  // Tier 17 - Template Engines & Web DSLs
  handlebars: {
    key: 'handlebars',
    label: 'Handlebars',
    color: '#F0772B',
    textBgColor: '#A84B12',
    svgPath: '/logos/handlebars.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['handlebars'],
    fileExtensions: ['hbs', 'handlebars'],
  },
  ejs: {
    key: 'ejs',
    label: 'EJS',
    color: '#B4CA65',
    textBgColor: '#748536',
    svgPath: '/logos/ejs.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['ejs'],
    fileExtensions: ['ejs'],
  },
  pug: {
    key: 'pug',
    label: 'Pug',
    color: '#A86454',
    textBgColor: '#6F3E33',
    svgPath: '/logos/pug.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['pug', 'jade'],
    fileExtensions: ['pug', 'jade'],
  },
  liquid: {
    key: 'liquid',
    label: 'Liquid',
    color: '#00847E',
    textBgColor: '#005753',
    svgPath: '/logos/liquid.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['liquidjs', 'liquid'],
    fileExtensions: ['liquid'],
  },
  jinja: {
    key: 'jinja',
    label: 'Jinja',
    color: '#B41717',
    textBgColor: '#780D0D',
    svgPath: '/logos/jinja.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['jinja', 'jinja2'],
    fileExtensions: ['jinja', 'j2', 'jinja2'],
  },
  mustache: {
    key: 'mustache',
    label: 'Mustache',
    color: '#000000',
    textBgColor: '#222222',
    svgPath: '/logos/mustache.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['mustache'],
    fileExtensions: ['mustache'],
  },
  nunjucks: {
    key: 'nunjucks',
    label: 'Nunjucks',
    color: '#1C4913',
    textBgColor: '#102E0A',
    svgPath: '/logos/nunjucks.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['nunjucks'],
    fileExtensions: ['njk', 'nunjucks'],
  },
  blade: {
    key: 'blade',
    label: 'Blade',
    color: '#F05340',
    textBgColor: '#AA3325',
    svgPath: '/logos/blade.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['blade'],
    fileExtensions: ['blade'],
  },
  twig: {
    key: 'twig',
    label: 'Twig',
    color: '#BFD730',
    textBgColor: '#7C8D1B',
    svgPath: '/logos/twig.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    packages: ['twig'],
    fileExtensions: ['twig'],
  },

  // Tier 18 - Modern Config Formats & Data DSLs
  toml: {
    key: 'toml',
    label: 'TOML',
    color: '#9C4121',
    textBgColor: '#6A2B14',
    svgPath: '/logos/toml.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['toml', '@iarna/toml', 'smol-toml'],
    fileExtensions: ['toml'],
  },
  hcl: {
    key: 'hcl',
    label: 'HashiCorp HCL',
    color: '#5C4EE5',
    textBgColor: '#3E33A8',
    svgPath: '/logos/hcl.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileExtensions: ['hcl'],
  },
  jsonnet: {
    key: 'jsonnet',
    label: 'Jsonnet',
    color: '#008080',
    textBgColor: '#005555',
    svgPath: '/logos/jsonnet.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['@google/jsonnet'],
    fileExtensions: ['jsonnet', 'libsonnet'],
  },
  cue: {
    key: 'cue',
    label: 'CUE',
    color: '#E0A83B',
    textBgColor: '#9E7321',
    svgPath: '/logos/cue.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileExtensions: ['cue'],
  },
  dhall: {
    key: 'dhall',
    label: 'Dhall',
    color: '#3B7BBF',
    textBgColor: '#265384',
    svgPath: '/logos/dhall.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileExtensions: ['dhall'],
  },
  kdl: {
    key: 'kdl',
    label: 'KDL',
    color: '#8A4B8F',
    textBgColor: '#592E5C',
    svgPath: '/logos/kdl.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['kdljs'],
    fileExtensions: ['kdl'],
  },
  mermaid: {
    key: 'mermaid',
    label: 'Mermaid',
    color: '#FF3670',
    textBgColor: '#B81845',
    svgPath: '/logos/mermaid.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['mermaid'],
    fileExtensions: ['mermaid', 'mmd'],
  },

  // Tier 19 - Shells, Automation & Scripting
  powershell: {
    key: 'powershell',
    label: 'PowerShell',
    color: '#5391FE',
    textBgColor: '#2659B6',
    svgPath: '/logos/powershell.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    fileExtensions: ['ps1', 'psm1', 'psd1'],
  },
  applescript: {
    key: 'applescript',
    label: 'AppleScript',
    color: '#1C1C1E',
    textBgColor: '#3A3A3C',
    svgPath: '/logos/applescript.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    fileExtensions: ['applescript', 'scpt'],
  },
  autohotkey: {
    key: 'autohotkey',
    label: 'AutoHotkey',
    color: '#334455',
    textBgColor: '#1E2A36',
    svgPath: '/logos/autohotkey.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    fileExtensions: ['ahk'],
  },
  fish: {
    key: 'fish',
    label: 'Fish Shell',
    color: '#D84949',
    textBgColor: '#8C2626',
    svgPath: '/logos/fish.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    fileExtensions: ['fish'],
  },
  batch: {
    key: 'batch',
    label: 'Batch / CMD',
    color: '#C1F12E',
    textBgColor: '#769911',
    svgPath: '/logos/batch.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    fileExtensions: ['bat', 'cmd'],
  },
  awk: {
    key: 'awk',
    label: 'AWK',
    color: '#333333',
    textBgColor: '#1A1A1A',
    svgPath: '/logos/awk.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    fileExtensions: ['awk'],
  },
  jq: {
    key: 'jq',
    label: 'jq',
    color: '#005571',
    textBgColor: '#003445',
    svgPath: '/logos/jq.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    packages: ['node-jq'],
    fileExtensions: ['jq'],
  },

  // Tier 20 - Shaders, GPU, WebAssembly & Low-Level
  webassembly: {
    key: 'webassembly',
    label: 'WebAssembly',
    color: '#654FF0',
    textBgColor: '#4332B3',
    svgPath: '/logos/webassembly.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    packages: ['webassembly'],
    fileExtensions: ['wasm', 'wat'],
  },
  wgsl: {
    key: 'wgsl',
    label: 'WGSL (WebGPU)',
    color: '#005A9C',
    textBgColor: '#003866',
    svgPath: '/logos/wgsl.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileExtensions: ['wgsl'],
  },
  glsl: {
    key: 'glsl',
    label: 'GLSL (OpenGL)',
    color: '#5586A4',
    textBgColor: '#36576C',
    svgPath: '/logos/glsl.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileExtensions: ['glsl', 'vert', 'frag', 'geom', 'comp'],
  },
  hlsl: {
    key: 'hlsl',
    label: 'HLSL (DirectX)',
    color: '#0078D7',
    textBgColor: '#004C87',
    svgPath: '/logos/hlsl.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileExtensions: ['hlsl', 'fx'],
  },
  cuda: {
    key: 'cuda',
    label: 'CUDA',
    color: '#76B900',
    textBgColor: '#4E7A00',
    svgPath: '/logos/cuda.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileExtensions: ['cu', 'cuh'],
  },
  opencl: {
    key: 'opencl',
    label: 'OpenCL',
    color: '#0086B3',
    textBgColor: '#005775',
    svgPath: '/logos/opencl.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileExtensions: ['cl'],
  },
  llvm: {
    key: 'llvm',
    label: 'LLVM IR',
    color: '#262626',
    textBgColor: '#141414',
    svgPath: '/logos/llvm.svg',
    variant: 'sandwichHex',
    scale: 0.8,
    fileExtensions: ['ll'],
  },

  // Tier 21 - Data Science, Math & Statistics
  matlab: {
    key: 'matlab',
    label: 'MATLAB',
    color: '#E16737',
    textBgColor: '#9C3C17',
    svgPath: '/logos/matlab.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileExtensions: ['m', 'mat', 'fig'],
  },
  octave: {
    key: 'octave',
    label: 'GNU Octave',
    color: '#0782BA',
    textBgColor: '#04547A',
    svgPath: '/logos/octave.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileExtensions: ['octave'],
  },
  mathematica: {
    key: 'mathematica',
    label: 'Mathematica',
    color: '#DD1100',
    textBgColor: '#990B00',
    svgPath: '/logos/mathematica.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileExtensions: ['nb', 'wl', 'wls'],
  },
  sas: {
    key: 'sas',
    label: 'SAS',
    color: '#00529B',
    textBgColor: '#003366',
    svgPath: '/logos/sas.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileExtensions: ['sas', 'sas7bdat'],
  },
  stata: {
    key: 'stata',
    label: 'Stata',
    color: '#1A5B8C',
    textBgColor: '#103957',
    svgPath: '/logos/stata.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileExtensions: ['do', 'ado', 'dta'],
  },
  spss: {
    key: 'spss',
    label: 'SPSS',
    color: '#BA0C2F',
    textBgColor: '#7A081F',
    svgPath: '/logos/spss.svg',
    variant: 'sandwichRounded',
    scale: 0.8,
    fileExtensions: ['sps', 'sav'],
  },

  // Tier 22 - Classical, Historical & Enterprise Legacy Languages
  cobol: {
    key: 'cobol',
    label: 'COBOL',
    color: '#005C8A',
    textBgColor: '#003854',
    svgPath: '/logos/cobol.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    fileExtensions: ['cbl', 'cob', 'cpy'],
  },
  fortran: {
    key: 'fortran',
    label: 'Fortran',
    color: '#734F96',
    textBgColor: '#4B3263',
    svgPath: '/logos/fortran.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    fileExtensions: ['f', 'for', 'f90', 'f95', 'f03', 'f08'],
  },
  pascal: {
    key: 'pascal',
    label: 'Pascal',
    color: '#E43B30',
    textBgColor: '#9B231B',
    svgPath: '/logos/pascal.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    fileExtensions: ['pas', 'pp'],
  },
  ada: {
    key: 'ada',
    label: 'Ada',
    color: '#02F88C',
    textBgColor: '#019655',
    svgPath: '/logos/ada.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    fileExtensions: ['adb', 'ads'],
  },
  delphi: {
    key: 'delphi',
    label: 'Delphi',
    color: '#EE1F35',
    textBgColor: '#9E1020',
    svgPath: '/logos/delphi.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    fileExtensions: ['dpr', 'dfm'],
  },
  visualbasic: {
    key: 'visualbasic',
    label: 'Visual Basic',
    color: '#225699',
    textBgColor: '#143560',
    svgPath: '/logos/visualbasic.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    fileExtensions: ['vb', 'vbs', 'vba'],
  },
  commonlisp: {
    key: 'commonlisp',
    label: 'Common Lisp',
    color: '#0F4C81',
    textBgColor: '#092C4C',
    svgPath: '/logos/commonlisp.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    fileExtensions: ['lisp', 'lsp'],
  },
  racket: {
    key: 'racket',
    label: 'Racket / Scheme',
    color: '#3C5CAA',
    textBgColor: '#233869',
    svgPath: '/logos/racket.svg',
    variant: 'sandwichSquare',
    scale: 0.8,
    fileExtensions: ['rkt', 'scm', 'ss'],
  },
};

// Index maps for high-performance O(1) matching
const PACKAGE_MAP = new Map<string, TechDefinition>();
const FILE_MAP = new Map<string, TechDefinition>();
const EXTENSION_MAP = new Map<string, TechDefinition>();
const FOLDER_MAP = new Map<string, TechDefinition>();

for (const tech of Object.values(TECH_CATALOG)) {
  if (tech.packages) {
    for (const pkg of tech.packages) {
      PACKAGE_MAP.set(pkg.toLowerCase(), tech);
    }
  }
  if (tech.fileNames) {
    for (const file of tech.fileNames) {
      FILE_MAP.set(file.toLowerCase(), tech);
    }
  }
  if (tech.fileExtensions) {
    for (const ext of tech.fileExtensions) {
      EXTENSION_MAP.set(ext.toLowerCase(), tech);
    }
  }
  if (tech.folderNames) {
    for (const folder of tech.folderNames) {
      FOLDER_MAP.set(folder.toLowerCase(), tech);
    }
  }
}

/**
 * Match a technology definition by its unique key.
 */
export function getTechByKey(key: string): TechDefinition | undefined {
  return TECH_CATALOG[key];
}

/**
 * Match a technology for an npm package dependency name.
 */
export function findTechForPackage(packageName: string): TechDefinition | undefined {
  const lower = packageName.toLowerCase();
  const direct = PACKAGE_MAP.get(lower);
  if (direct) return direct;

  // Prefix / scope matching (e.g. '@trpc/server' -> 'trpc')
  for (const [key, tech] of Object.entries(TECH_CATALOG)) {
    if (lower.startsWith(`@${key}/`) || lower.startsWith(`${key}-`) || lower.includes(`/${key}`)) {
      return tech;
    }
  }

  return undefined;
}

const GENERIC_EXTENSIONS = new Set([
  'js',
  'mjs',
  'cjs',
  'ts',
  'tsx',
  'jsx',
  'css',
  'scss',
  'sass',
  'html',
  'htm',
  'json',
  'yaml',
  'yml',
  'md',
  'mdx',
  'markdown',
  'txt',
  'svg',
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'ico',
  'avif',
  'bmp',
  'sh',
  'bash',
  'zsh',
  'sql',
  'py',
  'go',
  'rs',
  'c',
  'h',
  'cpp',
  'cs',
  'java',
  'kt',
  'swift',
  'php',
  'rb',
  'lua',
  'dart',
  'font',
  'index',
  'main',
  'app',
  'server',
  'client',
  'config',
  'utils',
  'helper',
  'helpers',
  'lib',
  'test',
  'spec',
  'types',
  'style',
  'styles',
  'theme',
  'themes',
  'icon',
  'icons',
  'view',
  'views',
  'component',
  'components',
]);

export interface FileTechContext {
  dependencies?: Set<string> | string[];
  filePath?: string;
  hasNext?: boolean;
  hasReact?: boolean;
  hasVue?: boolean;
}

export function hasProjectDep(context: FileTechContext | undefined, packageNameOrKey: string): boolean {
  if (!context) return false;
  const target = packageNameOrKey.toLowerCase();
  if (target === 'next' && context.hasNext !== undefined) return context.hasNext;
  if (target === 'react' && context.hasReact !== undefined) return context.hasReact;
  if (target === 'vue' && context.hasVue !== undefined) return context.hasVue;

  const deps = context.dependencies;
  if (!deps) return false;
  if (deps instanceof Set) {
    if (deps.has(target)) return true;
    let found = false;
    deps.forEach((dep) => {
      if (found) return;
      if (dep.startsWith(`${target}/`) || dep.startsWith(`@${target}/`) || dep.startsWith(`${target}-`)) {
        found = true;
      }
    });
    return found;
  } else if (Array.isArray(deps)) {
    return deps.some((dep) => {
      const d = dep.toLowerCase();
      return d === target || d.startsWith(`${target}/`) || d.startsWith(`@${target}/`) || d.startsWith(`${target}-`);
    });
  }
  return false;
}

export function hasAnyProjectDep(context: FileTechContext | undefined, depNames?: string[]): boolean {
  if (!depNames || depNames.length === 0) return true;
  for (let i = 0; i < depNames.length; i++) {
    if (hasProjectDep(context, depNames[i]!)) return true;
  }
  return false;
}

export interface TechDetectionRule {
  techKey: string;
  requiredDeps?: string[];
  exclusiveDeps?: string[];
  fileSuffixes?: string[];
  fileNames?: string[];
}

export const TECH_DETECTION_RULES: TechDetectionRule[] = [
  // 1. Next.js Route & App Convention Files
  {
    techKey: 'next',
    requiredDeps: ['next'],
    fileNames: [
      'page.tsx',
      'page.jsx',
      'page.js',
      'page.ts',
      'layout.tsx',
      'layout.jsx',
      'layout.js',
      'layout.ts',
      'template.tsx',
      'template.jsx',
      'template.js',
      'template.ts',
      'loading.tsx',
      'loading.jsx',
      'loading.js',
      'loading.ts',
      'error.tsx',
      'error.jsx',
      'error.js',
      'error.ts',
      'global-error.tsx',
      'global-error.jsx',
      'global-error.js',
      'global-error.ts',
      'not-found.tsx',
      'not-found.jsx',
      'not-found.js',
      'not-found.ts',
      'default.tsx',
      'default.jsx',
      'default.js',
      'default.ts',
      'route.ts',
      'route.js',
      'middleware.ts',
      'middleware.js',
      '_app.tsx',
      '_app.jsx',
      '_app.js',
      '_document.tsx',
      '_document.jsx',
      '_document.js',
      '_error.tsx',
      '_error.jsx',
      '_error.js',
      '404.tsx',
      '404.jsx',
      '404.js',
      '500.tsx',
      '500.jsx',
      '500.js',
    ],
  },
  // 2. Storybook Stories
  {
    techKey: 'storybook',
    fileSuffixes: ['.stories.tsx', '.stories.ts', '.stories.jsx', '.stories.js', '.stories.mdx'],
  },
  // 3. Angular Components, Services, Modules, Pipes & Directives
  {
    techKey: 'angular',
    requiredDeps: ['@angular/core', '@angular/common', '@angular/cli'],
    fileSuffixes: [
      '.component.ts',
      '.component.html',
      '.component.css',
      '.component.scss',
      '.component.spec.ts',
      '.service.ts',
      '.service.spec.ts',
      '.module.ts',
      '.directive.ts',
      '.pipe.ts',
      '.guard.ts',
    ],
    fileNames: ['angular.json'],
  },
  // 4. NestJS Controllers, Services, Modules, Guards & Interceptors
  {
    techKey: 'nestjs',
    requiredDeps: ['@nestjs/core', '@nestjs/common'],
    fileSuffixes: [
      '.controller.ts',
      '.controller.js',
      '.service.ts',
      '.service.js',
      '.module.ts',
      '.module.js',
      '.guard.ts',
      '.interceptor.ts',
      '.filter.ts',
      '.pipe.ts',
      '.gateway.ts',
      '.middleware.ts',
    ],
    fileNames: ['nest-cli.json'],
  },
  // 5. tRPC Routers & Config
  {
    techKey: 'trpc',
    requiredDeps: ['@trpc/server', '@trpc/client', '@trpc/react-query'],
    fileSuffixes: ['.router.ts', '.router.js'],
    fileNames: ['trpc.ts', 'trpc.config.ts'],
  },
  // 6. GraphQL Resolvers & Schemas
  {
    techKey: 'graphql',
    fileSuffixes: ['.graphql', '.gql', '.resolver.ts', '.resolver.js', '.schema.graphql', '.schema.gql'],
    fileNames: ['codegen.yml', 'codegen.yaml', 'codegen.ts'],
  },
  // 7. Testing Frameworks (Playwright, Cypress, Vitest, Jest)
  {
    techKey: 'playwright',
    requiredDeps: ['@playwright/test', 'playwright'],
    fileSuffixes: ['.e2e.ts', '.e2e.tsx', '.e2e.js', '.e2e-spec.ts'],
    fileNames: ['playwright.config.ts', 'playwright.config.js'],
  },
  {
    techKey: 'cypress',
    requiredDeps: ['cypress'],
    fileSuffixes: ['.cy.ts', '.cy.js', '.cy.jsx', '.cy.tsx'],
    fileNames: ['cypress.config.ts', 'cypress.config.js'],
  },
  {
    techKey: 'vitest',
    requiredDeps: ['vitest'],
    fileSuffixes: ['.test.ts', '.test.tsx', '.test.js', '.test.jsx', '.spec.ts', '.spec.tsx', '.spec.js', '.spec.jsx'],
    fileNames: ['vitest.config.ts', 'vitest.config.js', 'vitest.config.mjs'],
  },
  {
    techKey: 'jest',
    requiredDeps: ['jest', 'ts-jest', '@types/jest'],
    exclusiveDeps: ['vitest'],
    fileSuffixes: ['.test.ts', '.test.tsx', '.test.js', '.test.jsx', '.spec.ts', '.spec.tsx', '.spec.js', '.spec.jsx'],
    fileNames: ['jest.config.js', 'jest.config.ts', 'jest.config.mjs', 'jest.setup.ts', 'jest.setup.js'],
  },
  // 8. State Management & Schemas (Redux, MobX, Zustand, Pinia, Zod)
  {
    techKey: 'redux',
    requiredDeps: ['@reduxjs/toolkit', 'redux', 'react-redux'],
    fileSuffixes: ['.slice.ts', '.slice.js', '.actions.ts', '.reducer.ts'],
  },
  {
    techKey: 'mobx',
    requiredDeps: ['mobx', 'mobx-react', 'mobx-react-lite', 'mobx-state-tree'],
    fileSuffixes: ['.store.ts', '.store.js', 'store.ts', 'store.js', '.store.tsx', '.store.jsx'],
  },
  {
    techKey: 'zustand',
    requiredDeps: ['zustand'],
    exclusiveDeps: ['mobx'],
    fileSuffixes: ['.store.ts', '.store.js', 'store.ts', 'store.js', '.store.tsx', '.store.jsx'],
  },
  {
    techKey: 'pinia',
    requiredDeps: ['pinia'],
    fileSuffixes: ['.store.ts', '.store.js'],
  },
  {
    techKey: 'zod',
    requiredDeps: ['zod'],
    fileSuffixes: ['.schema.ts', '.schema.js', '.zod.ts'],
  },
  // 9. SvelteKit Route Conventions
  {
    techKey: 'svelte',
    requiredDeps: ['@sveltejs/kit', 'svelte'],
    fileNames: [
      '+page.svelte',
      '+page.ts',
      '+page.server.ts',
      '+layout.svelte',
      '+layout.ts',
      '+layout.server.ts',
      '+error.svelte',
      '+server.ts',
    ],
  },
  // 10. Nuxt Route & App Conventions
  {
    techKey: 'nuxt',
    requiredDeps: ['nuxt', 'nuxt3', '@nuxt/kit'],
    fileNames: ['app.vue', 'error.vue', 'nuxt.config.js', 'nuxt.config.ts'],
  },
  // 11. Astro Conventions
  {
    techKey: 'astro',
    fileNames: ['astro.config.mjs', 'astro.config.ts', 'astro.config.js'],
  },
  // 12. Mobile & Desktop (React Native, Expo, Flutter, Tauri, Electron)
  {
    techKey: 'reactnative',
    fileNames: ['metro.config.js', 'metro.config.ts', 'react-native.config.js', 'react-native.config.ts'],
  },
  {
    techKey: 'reactnative',
    requiredDeps: ['react-native', '@react-native/core', '@react-native-community/cli'],
    fileSuffixes: [
      '.native.tsx',
      '.native.ts',
      '.native.jsx',
      '.native.js',
      '.ios.tsx',
      '.ios.ts',
      '.ios.jsx',
      '.ios.js',
      '.android.tsx',
      '.android.ts',
      '.android.jsx',
      '.android.js',
    ],
  },
  {
    techKey: 'flutter',
    fileNames: ['pubspec.yaml', 'pubspec.lock', 'analysis_options.yaml'],
    fileSuffixes: ['widget.dart', 'screen.dart', 'page.dart', 'state.dart'],
  },
  {
    techKey: 'expo',
    requiredDeps: ['expo', 'react-native'],
    fileSuffixes: ['.native.tsx', '.native.ts', '.ios.tsx', '.android.tsx'],
    fileNames: ['app.json', 'app.config.js', 'app.config.ts'],
  },
  {
    techKey: 'tauri',
    requiredDeps: ['@tauri-apps/api', '@tauri-apps/cli'],
    fileNames: ['tauri.conf.json', 'tauri.config.json'],
  },
  {
    techKey: 'electron',
    requiredDeps: ['electron'],
    fileNames: ['electron-builder.json', 'electron-builder.yml'],
  },
  // 13. Drizzle & Prisma ORMs
  {
    techKey: 'drizzle',
    requiredDeps: ['drizzle-orm', 'drizzle-kit'],
    fileNames: ['drizzle.config.ts', 'drizzle.config.js'],
    fileSuffixes: ['.drizzle.ts'],
  },
  {
    techKey: 'prisma',
    requiredDeps: ['prisma', '@prisma/client'],
    fileNames: ['schema.prisma', 'seed.ts', 'prisma.ts'],
  },
  // 14. Ruby on Rails Conventions
  {
    techKey: 'rails',
    fileNames: [
      'routes.rb',
      'database.yml',
      'application.rb',
      'puma.rb',
      'seeds.rb',
      'cable.yml',
      'storage.yml',
      'rakefile',
    ],
    fileSuffixes: ['_controller.rb', '_job.rb', '_mailer.rb', '_channel.rb', '.html.erb', '.jbuilder', '.builder'],
  },
  // 15. Java & Spring Boot Conventions
  {
    techKey: 'spring',
    fileNames: [
      'application.properties',
      'application.yml',
      'application.yaml',
      'bootstrap.yml',
      'bootstrap.yaml',
      'application-dev.properties',
      'application-prod.properties',
      'application-dev.yml',
      'application-prod.yml',
    ],
    fileSuffixes: [
      'controller.java',
      'service.java',
      'repository.java',
      'application.java',
      'dto.java',
      'entity.java',
      'config.java',
    ],
  },
  // 16. .NET & ASP.NET Core Conventions
  {
    techKey: 'dotnet',
    fileNames: [
      'global.json',
      'appsettings.json',
      'appsettings.development.json',
      'appsettings.production.json',
      'directory.build.props',
      'directory.build.targets',
      'directory.packages.props',
    ],
    fileSuffixes: [
      '.csproj',
      '.fsproj',
      '.sln',
      'controller.cs',
      'dbcontext.cs',
      'service.cs',
      'hub.cs',
      'startup.cs',
      'program.cs',
    ],
  },
  // 17. Django Conventions
  {
    techKey: 'django',
    fileNames: [
      'manage.py',
      'settings.py',
      'urls.py',
      'wsgi.py',
      'asgi.py',
      'models.py',
      'views.py',
      'admin.py',
      'forms.py',
      'serializers.py',
    ],
  },
  // 18. FastAPI Conventions
  {
    techKey: 'fastapi',
    requiredDeps: ['fastapi'],
    fileNames: ['main.py'],
    fileSuffixes: ['.router.py', 'router.py'],
  },
  // 19. Laravel Conventions
  {
    techKey: 'laravel',
    fileNames: ['artisan', 'server.php'],
    fileSuffixes: ['.blade.php', 'controller.php'],
  },
  // 20. Go Language Conventions
  {
    techKey: 'go',
    fileNames: ['go.mod', 'go.sum', 'go.work'],
    fileSuffixes: ['_test.go'],
  },
  // 21. Rust Language Conventions
  {
    techKey: 'rust',
    fileNames: ['cargo.toml', 'cargo.lock'],
    fileSuffixes: ['main.rs', 'lib.rs', 'mod.rs'],
  },
  // 22. Swift & iOS Mobile Conventions
  {
    techKey: 'swift',
    fileNames: ['package.swift', 'podfile', 'podfile.lock', 'cartfile', 'info.plist'],
    fileSuffixes: ['appdelegate.swift', 'scenedelegate.swift', 'viewcontroller.swift'],
  },
  // 23. Kotlin & Android Mobile Conventions
  {
    techKey: 'kotlin',
    fileNames: ['androidmanifest.xml', 'build.gradle.kts', 'settings.gradle.kts'],
    fileSuffixes: ['activity.kt', 'fragment.kt', 'viewmodel.kt', 'adapter.kt'],
  },
  // 24. Docker & Compose Variants
  {
    techKey: 'docker',
    fileNames: [
      'dockerfile',
      'compose.yaml',
      'compose.yml',
      'docker-compose.yml',
      'docker-compose.yaml',
      '.dockerignore',
    ],
    fileSuffixes: ['.dockerfile', 'dockerfile'],
  },
  // 25. Kubernetes & Helm
  {
    techKey: 'kubernetes',
    fileNames: [
      'chart.yaml',
      'chart.lock',
      'values.yaml',
      'kustomization.yaml',
      'kustomization.yml',
      'k8s.yaml',
      'k8s.yml',
    ],
    fileSuffixes: ['.k8s.yaml', '.k8s.yml', '.k8s.json'],
  },
  // 26. Terraform & OpenTofu
  {
    techKey: 'terraform',
    fileNames: ['.terraform.lock.hcl', 'terraform.tfstate', 'terraform.tfstate.backup'],
    fileSuffixes: ['.tf', '.tfvars'],
  },
  // 27. CI/CD (GitHub Actions, GitLab CI, Jenkins)
  {
    techKey: 'gitlab',
    fileNames: ['.gitlab-ci.yml'],
  },
  {
    techKey: 'jenkins',
    fileNames: ['jenkinsfile'],
  },
  // 28. AI, LLM & Agentic Conventions
  {
    techKey: 'langchain',
    requiredDeps: ['langchain', '@langchain/core', 'llamaindex'],
    fileSuffixes: ['.chain.ts', '.chain.js', '.agent.ts', '.agent.js', '.tool.ts', '.tool.js'],
  },
  {
    techKey: 'ollama',
    fileNames: ['modelfile'],
  },
  {
    techKey: 'jupyter',
    fileSuffixes: ['.ipynb'],
  },
  // 29. Monorepos & Releases (Nx, Changesets, Lerna)
  {
    techKey: 'nx',
    fileNames: ['nx.json', 'project.json', 'workspace.json'],
  },
  {
    techKey: 'changesets',
    fileNames: ['config.json'],
    fileSuffixes: ['.changeset.md'],
  },
  {
    techKey: 'lerna',
    fileNames: ['lerna.json'],
  },
  // 30. API Contracts (OpenAPI / Swagger, Protobuf)
  {
    techKey: 'swagger',
    fileNames: ['openapi.yaml', 'openapi.json', 'swagger.yaml', 'swagger.json'],
    fileSuffixes: ['.openapi.yaml', '.openapi.json', '.swagger.json', '.swagger.yaml'],
  },
  {
    techKey: 'protobuf',
    fileNames: ['buf.yaml', 'buf.gen.yaml', 'buf.lock'],
    fileSuffixes: ['.proto'],
  },
  // 31. Streaming, Messaging & Advanced ORMs
  {
    techKey: 'kafka',
    fileNames: ['kafka.properties'],
    fileSuffixes: ['.kafka'],
  },
  {
    techKey: 'rabbitmq',
    fileNames: ['rabbitmq.conf'],
  },
  {
    techKey: 'kysely',
    fileNames: ['kysely.config.ts', 'kysely.config.js'],
    fileSuffixes: ['.kysely.ts', 'kysely.ts'],
  },
  {
    techKey: 'typeorm',
    requiredDeps: ['typeorm', '@mikro-orm/core'],
    fileNames: ['ormconfig.json', 'ormconfig.ts', 'ormconfig.js', 'mikro-orm.config.ts', 'mikro-orm.config.js'],
    fileSuffixes: ['.entity.ts', '.entity.js'],
  },
  {
    techKey: 'knex',
    fileNames: ['knexfile.js', 'knexfile.ts', 'knexfile.cjs'],
  },
  // 32. Auth, Security & Smart Contracts (Tier 8)
  {
    techKey: 'authjs',
    requiredDeps: ['next-auth', '@auth/core'],
    fileNames: ['auth.ts', 'auth.js'],
  },
  {
    techKey: 'authjs',
    fileNames: ['auth.config.ts', 'auth.config.js'],
    fileSuffixes: ['[...nextauth].ts', '[...nextauth].js', '[...nextauth].tsx', '[...nextauth].jsx'],
  },
  {
    techKey: 'solidity',
    fileNames: ['hardhat.config.ts', 'hardhat.config.js', 'foundry.toml', 'truffle-config.js'],
    fileSuffixes: ['.sol'],
  },
  {
    techKey: 'snyk',
    fileNames: ['.snyk'],
  },
  // 33. Headless CMS & Content Platforms (Tier 9)
  {
    techKey: 'sanity',
    fileNames: ['sanity.config.ts', 'sanity.config.js', 'sanity.cli.ts', 'sanity.cli.js'],
    fileSuffixes: ['.sanity.ts', '.sanity.js'],
  },
  {
    techKey: 'payload',
    fileNames: ['payload.config.ts', 'payload.config.js'],
  },
  {
    techKey: 'strapi',
    requiredDeps: ['@strapi/strapi', '@strapi/core'],
    fileNames: ['server.js', 'server.ts', 'admin.js', 'admin.ts'],
  },
  // 34. Search Engines & Vector Stores (Tier 10)
  {
    techKey: 'elasticsearch',
    fileNames: ['elasticsearch.yml', 'opensearch.yml'],
  },
  {
    techKey: 'meilisearch',
    fileNames: ['meilisearch.toml'],
  },
  // 35. Observability, APM & Modern Logging (Tier 11)
  {
    techKey: 'sentry',
    fileNames: [
      'sentry.client.config.ts',
      'sentry.client.config.js',
      'sentry.server.config.ts',
      'sentry.server.config.js',
      'sentry.edge.config.ts',
      'sentry.edge.config.js',
      'sentry.properties',
    ],
  },
  {
    techKey: 'opentelemetry',
    fileNames: ['otel-collector-config.yaml', 'otel-collector.yaml', 'otel.config.ts'],
  },
  {
    techKey: 'prometheus',
    fileNames: ['prometheus.yml', 'prometheus.yaml'],
  },
  // 36. Modern Serverless & App IaC (Tier 12)
  {
    techKey: 'sst',
    fileNames: ['sst.config.ts', 'sst.config.js'],
  },
  {
    techKey: 'serverless',
    fileNames: ['serverless.yml', 'serverless.yaml', 'serverless.ts', 'serverless.js'],
  },
  {
    techKey: 'awscdk',
    fileNames: ['cdk.json', 'cdk.context.json'],
  },
  // 37. Background Queues, Durable Execution & Payments (Tier 13)
  {
    techKey: 'bullmq',
    requiredDeps: ['bullmq', 'bull', '@nestjs/bullmq', '@nestjs/bull'],
    fileSuffixes: ['.worker.ts', '.worker.js', '.queue.ts', '.queue.js', '.job.ts', '.job.js'],
  },
  {
    techKey: 'temporal',
    fileNames: ['temporal.yaml', 'temporal.yml'],
    fileSuffixes: ['.workflow.ts', '.workflow.js', '.activity.ts', '.activity.js'],
  },
  {
    techKey: 'inngest',
    fileNames: ['inngest.config.ts', 'inngest.config.js'],
    fileSuffixes: ['.inngest.ts', '.inngest.js'],
  },
  {
    techKey: 'triggerdev',
    fileNames: ['trigger.config.ts', 'trigger.config.js'],
  },
  // 38. Core JavaScript Utilities & CLI Engines (Tier 14)
  {
    techKey: 'dotenv',
    fileNames: ['.env', '.env.example', '.env.local', '.env.development', '.env.production'],
  },
  // 39. Parsers & Compilers (Terser, Acorn, JSON5)
  {
    techKey: 'terser',
    fileNames: ['terser.config.js', 'terser.config.json', '.terserrc'],
  },
  {
    techKey: 'json5',
    fileSuffixes: ['.json5'],
  },
];

/**
 * Match a technology for a filename (config file, source file, etc.).
 * Takes project dependencies into account to accurately identify Next.js route conventions,
 * Angular components/services, NestJS controllers/services, React hooks, and React/Vue/Solid components in .tsx/.jsx files.
 */
export function findTechForFile(filename: string, context?: FileTechContext): TechDefinition | undefined {
  const clean = filename.startsWith('.') ? filename.slice(1) : filename;
  const lower = filename.toLowerCase();
  const lowerClean = clean.toLowerCase();

  // 1. Exact filename match (e.g. 'vite.config.ts', 'dockerfile')
  const direct = FILE_MAP.get(lower) ?? FILE_MAP.get(lowerClean);
  if (direct) return direct;

  // Dockerfile variants (Dockerfile.dev, Dockerfile.prod) and docker-compose overrides
  if (
    lowerClean.startsWith('dockerfile.') ||
    lowerClean.startsWith('dockerfile-') ||
    lowerClean.startsWith('docker-compose.')
  ) {
    return TECH_CATALOG['docker'];
  }

  // GitHub Actions workflow files inside .github/workflows
  if (context?.filePath && context.filePath.includes('/.github/workflows/')) {
    return TECH_CATALOG['github'];
  }

  // Changesets markdown files inside .changeset
  if (context?.filePath && context.filePath.includes('/.changeset/')) {
    return TECH_CATALOG['changesets'];
  }

  const parts = lower.split('.');
  const ext = parts.length > 1 ? (parts.pop() ?? '') : '';
  const baseNameClean = (filename.startsWith('.') ? filename.slice(1) : filename).replace(/\.[^/.]+$/, '');

  // 2. Evaluate declarative technology detection rules (Angular, NestJS, Storybook, Redux, Vitest, Jest, etc.)
  for (let i = 0; i < TECH_DETECTION_RULES.length; i++) {
    const rule = TECH_DETECTION_RULES[i]!;
    if (rule.requiredDeps && !hasAnyProjectDep(context, rule.requiredDeps)) continue;
    if (rule.exclusiveDeps && hasAnyProjectDep(context, rule.exclusiveDeps)) continue;

    if (rule.fileNames && rule.fileNames.includes(lowerClean)) {
      return TECH_CATALOG[rule.techKey];
    }

    if (rule.fileSuffixes) {
      for (let s = 0; s < rule.fileSuffixes.length; s++) {
        if (lowerClean.endsWith(rule.fileSuffixes[s]!)) {
          return TECH_CATALOG[rule.techKey];
        }
      }
    }
  }

  // 3. React Hooks: use[A-Z]... (requires React or Next.js dependency)
  const isHookName = baseNameClean.startsWith('use') && /^[A-Z]/.test(baseNameClean.slice(3));
  const isHookPath = context?.filePath ? context.filePath.includes('/hooks/') : false;
  if (
    (isHookName || isHookPath) &&
    (hasProjectDep(context, 'react') || hasProjectDep(context, 'next')) &&
    ['ts', 'tsx', 'js', 'jsx'].includes(ext)
  ) {
    return TECH_CATALOG['react'];
  }

  // 4. Vue TSX / JSX components (requires Vue dependency and no React dependency)
  if (
    (ext === 'tsx' || ext === 'jsx') &&
    hasProjectDep(context, 'vue') &&
    !hasProjectDep(context, 'react') &&
    !hasProjectDep(context, 'next')
  ) {
    return TECH_CATALOG['vue'];
  }

  // 5. SolidJS TSX / JSX components (requires Solid dependency and no React dependency)
  if (
    (ext === 'tsx' || ext === 'jsx') &&
    hasProjectDep(context, 'solid-js') &&
    !hasProjectDep(context, 'react') &&
    !hasProjectDep(context, 'next')
  ) {
    return TECH_CATALOG['solid'];
  }

  // 6. React Components: PascalCase .tsx or any .jsx (requires React or Next.js dependency)
  const isPascalCase = /^[A-Z][a-zA-Z0-9]*$/.test(baseNameClean);
  const isComponentPath = context?.filePath ? context.filePath.includes('/components/') : false;
  if (
    (ext === 'jsx' || (ext === 'tsx' && (isPascalCase || isComponentPath))) &&
    (hasProjectDep(context, 'react') || hasProjectDep(context, 'next'))
  ) {
    return TECH_CATALOG['react'];
  }

  // 7. Specific technology keyword matching in filename tokens (e.g. 'three.js', 'tailwind.css', 'docker-compose.yml')
  const tokens = lowerClean.split(/[-_.]/);
  for (let t = 0; t < tokens.length; t++) {
    const token = tokens[t];
    if (token && TECH_CATALOG[token] && !GENERIC_EXTENSIONS.has(token)) {
      return TECH_CATALOG[token];
    }
  }

  // 8. Compound and specific extensions (e.g. '.d.ts')
  if (lower.endsWith('.d.ts')) {
    return TECH_CATALOG['typescript'];
  }

  // 9. Extension matching (e.g. '.jsx' -> react, '.tsx' -> tsx, '.ts' -> typescript, '.js' -> javascript, '.png' -> image)
  if (ext && EXTENSION_MAP.has(ext)) {
    return EXTENSION_MAP.get(ext);
  }

  return undefined;
}

/**
 * Match a technology for a directory path and its files.
 */
export function findTechForFolder(folderPath: string, files: string[] = []): TechDefinition | undefined {
  const parts = folderPath.split('/').filter(Boolean);
  const basename = (parts[parts.length - 1] ?? '').toLowerCase();

  const folderTech = FOLDER_MAP.get(basename);
  if (folderTech) return folderTech;

  // Check files inside the directory
  if (Array.isArray(files) && files.length > 0) {
    if (files.some((f) => f.endsWith('.vue'))) return TECH_CATALOG['vue'];
    if (files.some((f) => f.endsWith('.svelte'))) return TECH_CATALOG['svelte'];
    if (files.some((f) => f.endsWith('.tsx') || f.endsWith('.jsx'))) return TECH_CATALOG['react'];
    if (files.some((f) => f.includes('.test.') || f.includes('.spec.'))) return TECH_CATALOG['jest'];
    if (files.some((f) => f.endsWith('.styled.ts') || f.endsWith('.styled.tsx') || f.endsWith('.module.css'))) {
      return TECH_CATALOG['styled'];
    }
    if (files.some((f) => f.endsWith('.ts') || f.endsWith('.d.ts'))) return TECH_CATALOG['typescript'];
    if (files.some((f) => f.endsWith('.js') || f.endsWith('.mjs') || f.endsWith('.cjs'))) {
      return TECH_CATALOG['javascript'];
    }
  }

  return undefined;
}
