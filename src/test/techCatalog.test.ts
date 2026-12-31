import { describe, it, expect } from 'vitest';
import {
  TECH_CATALOG,
  getTechByKey,
  findTechForPackage,
  findTechForFile,
  findTechForFolder,
} from '@/config/techCatalog';
import { iconRegistry } from '@/components/canvas/NodeAtom/icons';

describe('TECH_CATALOG', () => {
  it('covers more than 100 technologies and asset types', () => {
    const techKeys = Object.keys(TECH_CATALOG);
    expect(techKeys.length).toBeGreaterThanOrEqual(100);
  });

  it('validates that every technology definition has valid colors, scales, and labels', () => {
    for (const [key, tech] of Object.entries(TECH_CATALOG)) {
      expect(tech.key).toBe(key);
      expect(tech.label.length).toBeGreaterThan(0);
      expect(tech.color).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(tech.textBgColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(tech.scale).toBeGreaterThan(0);
      if (tech.svgPath) {
        expect(tech.svgPath).toMatch(/^\/logos\/[a-z0-9-_.]+\.svg$/);
      }
    }
  });

  describe('findTechForPackage', () => {
    it('matches exact package names', () => {
      expect(findTechForPackage('tailwindcss')?.key).toBe('tailwind');
      expect(findTechForPackage('vite')?.key).toBe('vite');
      expect(findTechForPackage('vitest')?.key).toBe('vitest');
      expect(findTechForPackage('prisma')?.key).toBe('prisma');
      expect(findTechForPackage('@prisma/client')?.key).toBe('prisma');
      expect(findTechForPackage('vue')?.key).toBe('vue');
      expect(findTechForPackage('svelte')?.key).toBe('svelte');
      expect(findTechForPackage('express')?.key).toBe('express');
      expect(findTechForPackage('fastify')?.key).toBe('fastify');
      expect(findTechForPackage('redis')?.key).toBe('redis');
      expect(findTechForPackage('mongodb')?.key).toBe('mongodb');
      expect(findTechForPackage('graphql')?.key).toBe('graphql');
      expect(findTechForPackage('zod')?.key).toBe('zod');
      expect(findTechForPackage('axios')?.key).toBe('axios');
      expect(findTechForPackage('pinia')?.key).toBe('pinia');
      expect(findTechForPackage('openai')?.key).toBe('openai');
      expect(findTechForPackage('elysia')?.key).toBe('elysia');
      expect(findTechForPackage('htmx.org')?.key).toBe('htmx');
      expect(findTechForPackage('valibot')?.key).toBe('valibot');
      expect(findTechForPackage('effect')?.key).toBe('effect');
      expect(findTechForPackage('oxlint')?.key).toBe('oxlint');
      expect(findTechForPackage('oxc-parser')?.key).toBe('oxlint');
    });

    it('matches scoped packages and prefixes', () => {
      expect(findTechForPackage('@trpc/server')?.key).toBe('trpc');
      expect(findTechForPackage('@nestjs/core')?.key).toBe('nestjs');
      expect(findTechForPackage('@storybook/react')?.key).toBe('storybook');
      expect(findTechForPackage('@angular/core')?.key).toBe('angular');
      expect(findTechForPackage('@tanstack/react-query')?.key).toBe('tanstack');
      expect(findTechForPackage('@playwright/test')?.key).toBe('playwright');
      expect(findTechForPackage('@radix-ui/react-dialog')?.key).toBe('radixui');
      expect(findTechForPackage('@sentry/nextjs')?.key).toBe('sentry');
      expect(findTechForPackage('lucide-react')?.key).toBe('lucide');
      expect(findTechForPackage('posthog-js')?.key).toBe('posthog');
    });

    it('returns undefined for unknown package', () => {
      expect(findTechForPackage('nonexistent-obscure-package-xyz')).toBeUndefined();
    });
  });

  describe('findTechForFile', () => {
    it('matches exact configuration filenames', () => {
      expect(findTechForFile('uv.lock')?.key).toBe('uv');
      expect(findTechForFile('mise.toml')?.key).toBe('mise');
      expect(findTechForFile('.mise.toml')?.key).toBe('mise');
      expect(findTechForFile('.zed/settings.json')?.key).toBe('zed');
      expect(findTechForFile('.oxlintrc.json')?.key).toBe('oxlint');
      expect(findTechForFile('oxlint.json')?.key).toBe('oxlint');
      expect(findTechForFile('vite.config.ts')?.key).toBe('vite');
      expect(findTechForFile('vite.config.js')?.key).toBe('vite');
      expect(findTechForFile('tailwind.config.js')?.key).toBe('tailwind');
      expect(findTechForFile('turbo.json')?.key).toBe('turborepo');
      expect(findTechForFile('Dockerfile')?.key).toBe('docker');
      expect(findTechForFile('docker-compose.yml')?.key).toBe('docker');
      expect(findTechForFile('schema.prisma')?.key).toBe('prisma');
      expect(findTechForFile('biome.json')?.key).toBe('biome');
      expect(findTechForFile('playwright.config.ts')?.key).toBe('playwright');
      expect(findTechForFile('cypress.config.ts')?.key).toBe('cypress');
      expect(findTechForFile('drizzle.config.ts')?.key).toBe('drizzle');
      expect(findTechForFile('tauri.conf.json')?.key).toBe('tauri');
      expect(findTechForFile('components.json')?.key).toBe('shadcnui');
      expect(findTechForFile('wrangler.toml')?.key).toBe('cloudflare');
    });

    it('matches language extensions', () => {
      expect(findTechForFile('main.ts')?.key).toBe('typescript');
      expect(findTechForFile('types.d.ts')?.key).toBe('typescript');
      expect(findTechForFile('Button.tsx')?.key).toBe('tsx');
      expect(findTechForFile('Button.jsx')?.key).toBe('react');
      expect(findTechForFile('utils.js')?.key).toBe('javascript');
      expect(findTechForFile('App.vue')?.key).toBe('vue');
      expect(findTechForFile('Component.svelte')?.key).toBe('svelte');
      expect(findTechForFile('main.rs')?.key).toBe('rust');
      expect(findTechForFile('server.go')?.key).toBe('go');
      expect(findTechForFile('script.py')?.key).toBe('python');
      expect(findTechForFile('README.md')?.key).toBe('markdown');
      expect(findTechForFile('notes.txt')?.key).toBe('document');
      expect(findTechForFile('hero.png')?.key).toBe('image');
      expect(findTechForFile('avatar.jpg')?.key).toBe('image');
      expect(findTechForFile('three.js')?.key).toBe('three');
      expect(findTechForFile('three-utils.ts')?.key).toBe('three');
      expect(findTechForFile('tailwind.css')?.key).toBe('tailwind');
      expect(findTechForFile('index.html')?.key).toBe('html');
      expect(findTechForFile('global.css')?.key).toBe('css');
      expect(findTechForFile('style.scss')?.key).toBe('sass');
      expect(findTechForFile('schema.graphql')?.key).toBe('graphql');
      expect(findTechForFile('script.sh')?.key).toBe('bash');
      expect(findTechForFile('vector.svg')?.key).toBe('svg');
      expect(findTechForFile('inter.woff2')?.key).toBe('font');
      expect(findTechForFile('main.cpp')?.key).toBe('cpp');
      expect(findTechForFile('Main.java')?.key).toBe('java');
      expect(findTechForFile('App.swift')?.key).toBe('swift');
      expect(findTechForFile('index.php')?.key).toBe('php');
      expect(findTechForFile('infra.tf')?.key).toBe('terraform');
    });

    it('detects Next.js route and convention files only when Next.js is a dependency', () => {
      const nextContext = { dependencies: new Set(['next', 'react']) };
      expect(findTechForFile('page.tsx', nextContext)?.key).toBe('next');
      expect(findTechForFile('layout.tsx', nextContext)?.key).toBe('next');
      expect(findTechForFile('loading.tsx', nextContext)?.key).toBe('next');
      expect(findTechForFile('error.tsx', nextContext)?.key).toBe('next');
      expect(findTechForFile('not-found.tsx', nextContext)?.key).toBe('next');
      expect(findTechForFile('global-error.tsx', nextContext)?.key).toBe('next');
      expect(findTechForFile('template.tsx', nextContext)?.key).toBe('next');
      expect(findTechForFile('_app.tsx', nextContext)?.key).toBe('next');
      expect(findTechForFile('_document.tsx', nextContext)?.key).toBe('next');

      const nonNextContext = { dependencies: new Set(['express']) };
      expect(findTechForFile('page.tsx', nonNextContext)?.key).toBe('tsx');
      expect(findTechForFile('layout.tsx', nonNextContext)?.key).toBe('tsx');
    });

    it('detects React hooks and components when React is a dependency', () => {
      const reactContext = { dependencies: new Set(['react', 'react-dom']) };
      expect(findTechForFile('useTimeline.ts', reactContext)?.key).toBe('react');
      expect(findTechForFile('useTreeData.ts', reactContext)?.key).toBe('react');
      expect(findTechForFile('Button.tsx', reactContext)?.key).toBe('react');
      expect(findTechForFile('treeGraph.ts', reactContext)?.key).toBe('typescript');

      const nonReactContext = { dependencies: new Set(['express']) };
      expect(findTechForFile('useTimeline.ts', nonReactContext)?.key).toBe('typescript');
      expect(findTechForFile('Button.tsx', nonReactContext)?.key).toBe('tsx');
    });

    it('detects Vue components in .tsx when Vue is a dependency and React is not', () => {
      const vueContext = { dependencies: new Set(['vue']) };
      expect(findTechForFile('Button.tsx', vueContext)?.key).toBe('vue');
      expect(findTechForFile('App.vue', vueContext)?.key).toBe('vue');
    });

    it('detects Angular components, services, and modules when Angular is a dependency', () => {
      const angularContext = { dependencies: new Set(['@angular/core', '@angular/common']) };
      expect(findTechForFile('hero.component.ts', angularContext)?.key).toBe('angular');
      expect(findTechForFile('hero.component.html', angularContext)?.key).toBe('angular');
      expect(findTechForFile('auth.service.ts', angularContext)?.key).toBe('angular');
      expect(findTechForFile('app.module.ts', angularContext)?.key).toBe('angular');
      expect(findTechForFile('auth.guard.ts', angularContext)?.key).toBe('angular');

      const nonAngularContext = { dependencies: new Set(['express']) };
      expect(findTechForFile('hero.component.ts', nonAngularContext)?.key).toBe('typescript');
    });

    it('detects NestJS controllers, services, modules and guards when NestJS is a dependency', () => {
      const nestContext = { dependencies: new Set(['@nestjs/core', '@nestjs/common']) };
      expect(findTechForFile('users.controller.ts', nestContext)?.key).toBe('nestjs');
      expect(findTechForFile('users.service.ts', nestContext)?.key).toBe('nestjs');
      expect(findTechForFile('users.module.ts', nestContext)?.key).toBe('nestjs');
      expect(findTechForFile('jwt-auth.guard.ts', nestContext)?.key).toBe('nestjs');

      const nonNestContext = { dependencies: new Set(['express']) };
      expect(findTechForFile('users.controller.ts', nonNestContext)?.key).toBe('typescript');
    });

    it('detects Storybook stories, tRPC routers, and GraphQL resolvers', () => {
      expect(findTechForFile('Button.stories.tsx')?.key).toBe('storybook');
      expect(findTechForFile('user.resolver.ts')?.key).toBe('graphql');
      expect(findTechForFile('appRouter.router.ts', { dependencies: new Set(['@trpc/server']) })?.key).toBe('trpc');
    });

    it('detects Vitest vs Jest test files based on project dependencies', () => {
      const vitestContext = { dependencies: new Set(['vitest']) };
      expect(findTechForFile('math.test.ts', vitestContext)?.key).toBe('vitest');
      expect(findTechForFile('math.spec.ts', vitestContext)?.key).toBe('vitest');

      const jestContext = { dependencies: new Set(['jest']) };
      expect(findTechForFile('math.test.ts', jestContext)?.key).toBe('jest');
      expect(findTechForFile('math.spec.ts', jestContext)?.key).toBe('jest');
    });

    it('detects Playwright and Cypress test files based on project dependencies', () => {
      const playwrightContext = { dependencies: new Set(['@playwright/test']) };
      expect(findTechForFile('login.e2e.ts', playwrightContext)?.key).toBe('playwright');

      const cypressContext = { dependencies: new Set(['cypress']) };
      expect(findTechForFile('login.cy.ts', cypressContext)?.key).toBe('cypress');
    });

    it('detects Redux slices, Pinia stores, and Zod schemas', () => {
      expect(findTechForFile('auth.slice.ts', { dependencies: new Set(['@reduxjs/toolkit']) })?.key).toBe('redux');
      expect(findTechForFile('cart.store.ts', { dependencies: new Set(['pinia']) })?.key).toBe('pinia');
      expect(findTechForFile('user.schema.ts', { dependencies: new Set(['zod']) })?.key).toBe('zod');
    });

    it('detects React Native, MobX, and Zustand based on project dependencies', () => {
      expect(findTechForPackage('react-native')?.key).toBe('reactnative');
      expect(findTechForFile('metro.config.js')?.key).toBe('reactnative');
      expect(findTechForFile('HomeScreen.native.tsx', { dependencies: new Set(['react-native']) })?.key).toBe(
        'reactnative',
      );
      expect(findTechForFile('HomeScreen.native.tsx')?.key).toBe('tsx');

      expect(findTechForPackage('mobx')?.key).toBe('mobx');
      expect(findTechForFile('userStore.ts', { dependencies: new Set(['mobx']) })?.key).toBe('mobx');
      expect(findTechForFile('counter.store.ts', { dependencies: new Set(['mobx-react']) })?.key).toBe('mobx');

      expect(findTechForPackage('zustand')?.key).toBe('zustand');
      expect(findTechForFile('useCartStore.ts', { dependencies: new Set(['zustand']) })?.key).toBe('zustand');
      expect(findTechForFile('app.store.ts', { dependencies: new Set(['zustand']) })?.key).toBe('zustand');
    });

    it('detects Ruby on Rails conventions and differentiates from generic Ruby', () => {
      expect(findTechForFile('routes.rb')?.key).toBe('rails');
      expect(findTechForFile('database.yml')?.key).toBe('rails');
      expect(findTechForFile('users_controller.rb')?.key).toBe('rails');
      expect(findTechForFile('index.html.erb')?.key).toBe('rails');
      expect(findTechForFile('send_notification_job.rb')?.key).toBe('rails');
      expect(findTechForFile('calculator.rb')?.key).toBe('ruby');
    });

    it('detects Spring Boot conventions and differentiates from generic Java', () => {
      expect(findTechForFile('application.properties')?.key).toBe('spring');
      expect(findTechForFile('application.yml')?.key).toBe('spring');
      expect(findTechForFile('UserController.java')?.key).toBe('spring');
      expect(findTechForFile('OrderService.java')?.key).toBe('spring');
      expect(findTechForFile('CustomerRepository.java')?.key).toBe('spring');
      expect(findTechForFile('DemoApplication.java')?.key).toBe('spring');
      expect(findTechForFile('MathUtils.java')?.key).toBe('java');
    });

    it('detects .NET conventions and differentiates from generic C#', () => {
      expect(findTechForFile('appsettings.json')?.key).toBe('dotnet');
      expect(findTechForFile('MyApi.csproj')?.key).toBe('dotnet');
      expect(findTechForFile('Solution.sln')?.key).toBe('dotnet');
      expect(findTechForFile('WeatherForecastController.cs')?.key).toBe('dotnet');
      expect(findTechForFile('AppDbContext.cs')?.key).toBe('dotnet');
      expect(findTechForFile('StringUtils.cs')?.key).toBe('csharp');
    });

    it('detects Flutter conventions and differentiates from generic Dart', () => {
      expect(findTechForFile('pubspec.yaml')?.key).toBe('flutter');
      expect(findTechForFile('home_screen.dart')?.key).toBe('flutter');
      expect(findTechForFile('user_widget.dart')?.key).toBe('flutter');
      expect(findTechForFile('math_helper.dart')?.key).toBe('dart');
    });

    it('detects Django and FastAPI conventions', () => {
      expect(findTechForFile('manage.py')?.key).toBe('django');
      expect(findTechForFile('settings.py')?.key).toBe('django');
      expect(findTechForFile('urls.py')?.key).toBe('django');
      expect(findTechForFile('views.py')?.key).toBe('django');
      expect(findTechForFile('models.py')?.key).toBe('django');
      expect(findTechForFile('main.py', { dependencies: new Set(['fastapi']) })?.key).toBe('fastapi');
      expect(findTechForFile('users.router.py', { dependencies: new Set(['fastapi']) })?.key).toBe('fastapi');
    });

    it('detects Laravel conventions and blade templates', () => {
      expect(findTechForFile('artisan')?.key).toBe('laravel');
      expect(findTechForFile('welcome.blade.php')?.key).toBe('laravel');
      expect(findTechForFile('UserController.php')?.key).toBe('laravel');
      expect(findTechForFile('helper.php')?.key).toBe('php');
    });

    it('detects Go, Rust, Swift, and Kotlin conventions', () => {
      expect(findTechForFile('go.mod')?.key).toBe('go');
      expect(findTechForFile('server_test.go')?.key).toBe('go');
      expect(findTechForFile('server.go')?.key).toBe('go');

      expect(findTechForFile('Cargo.toml')?.key).toBe('rust');
      expect(findTechForFile('main.rs')?.key).toBe('rust');
      expect(findTechForFile('lib.rs')?.key).toBe('rust');

      expect(findTechForFile('Package.swift')?.key).toBe('swift');
      expect(findTechForFile('SceneDelegate.swift')?.key).toBe('swift');
      expect(findTechForFile('AppDelegate.swift')?.key).toBe('swift');
      expect(findTechForFile('Info.plist')?.key).toBe('swift');

      expect(findTechForFile('AndroidManifest.xml')?.key).toBe('kotlin');
      expect(findTechForFile('MainActivity.kt')?.key).toBe('kotlin');
      expect(findTechForFile('UserViewModel.kt')?.key).toBe('kotlin');
    });

    it('detects Docker, Kubernetes, Terraform, and CI/CD conventions', () => {
      expect(findTechForFile('Dockerfile.dev')?.key).toBe('docker');
      expect(findTechForFile('Dockerfile.production')?.key).toBe('docker');
      expect(findTechForFile('docker-compose.prod.yml')?.key).toBe('docker');
      expect(findTechForFile('compose.yaml')?.key).toBe('docker');

      expect(findTechForFile('deployment.k8s.yaml')?.key).toBe('kubernetes');
      expect(findTechForFile('k8s.yaml')?.key).toBe('kubernetes');
      expect(findTechForFile('kustomization.yaml')?.key).toBe('kubernetes');
      expect(findTechForFile('Chart.yaml')?.key).toBe('helm');
      expect(findTechForFile('values.yaml')?.key).toBe('helm');

      expect(findTechForFile('main.tf')?.key).toBe('terraform');
      expect(findTechForFile('terraform.tfvars')?.key).toBe('terraform');
      expect(findTechForFile('.terraform.lock.hcl')?.key).toBe('terraform');

      expect(findTechForFile('ci.yml', { filePath: '/my-project/.github/workflows/ci.yml' })?.key).toBe('github');
      expect(findTechForFile('.gitlab-ci.yml')?.key).toBe('gitlab');
      expect(findTechForFile('Jenkinsfile')?.key).toBe('jenkins');
    });

    it('detects AI, LLM and agentic files (LangChain, Ollama, Jupyter)', () => {
      expect(findTechForPackage('langchain')?.key).toBe('langchain');
      expect(findTechForPackage('llamaindex')?.key).toBe('langchain');
      expect(findTechForFile('qa.chain.ts', { dependencies: new Set(['langchain']) })?.key).toBe('langchain');
      expect(findTechForFile('researcher.agent.ts', { dependencies: new Set(['@langchain/core']) })?.key).toBe(
        'langchain',
      );
      expect(findTechForFile('Modelfile')?.key).toBe('ollama');
      expect(findTechForFile('model.ipynb')?.key).toBe('jupyter');
    });

    it('detects monorepos, changesets, and API contracts (Nx, Lerna, Swagger, Protobuf)', () => {
      expect(findTechForPackage('nx')?.key).toBe('nx');
      expect(findTechForFile('nx.json')?.key).toBe('nx');
      expect(findTechForFile('project.json')?.key).toBe('nx');

      expect(findTechForPackage('@changesets/cli')?.key).toBe('changesets');
      expect(findTechForFile('config.json', { filePath: '/repo/.changeset/config.json' })?.key).toBe('changesets');
      expect(findTechForFile('cool-fix.md', { filePath: '/repo/.changeset/cool-fix.md' })?.key).toBe('changesets');

      expect(findTechForPackage('lerna')?.key).toBe('lerna');
      expect(findTechForFile('lerna.json')?.key).toBe('lerna');

      expect(findTechForFile('openapi.yaml')?.key).toBe('swagger');
      expect(findTechForFile('swagger.json')?.key).toBe('swagger');

      expect(findTechForFile('service.proto')?.key).toBe('protobuf');
      expect(findTechForFile('buf.yaml')?.key).toBe('protobuf');
    });

    it('detects streaming, messaging, and modern ORMs (Kafka, RabbitMQ, Kysely, TypeORM, Knex)', () => {
      expect(findTechForPackage('kafkajs')?.key).toBe('kafka');
      expect(findTechForFile('kafka.properties')?.key).toBe('kafka');
      expect(findTechForFile('topic.kafka')?.key).toBe('kafka');

      expect(findTechForPackage('amqplib')?.key).toBe('rabbitmq');
      expect(findTechForFile('rabbitmq.conf')?.key).toBe('rabbitmq');

      expect(findTechForPackage('kysely')?.key).toBe('kysely');
      expect(findTechForFile('kysely.config.ts')?.key).toBe('kysely');

      expect(findTechForPackage('typeorm')?.key).toBe('typeorm');
      expect(findTechForFile('ormconfig.json')?.key).toBe('typeorm');
      expect(findTechForFile('user.entity.ts', { dependencies: new Set(['typeorm']) })?.key).toBe('typeorm');

      expect(findTechForPackage('knex')?.key).toBe('knex');
      expect(findTechForFile('knexfile.js')?.key).toBe('knex');
    });

    it('detects Auth, Security, Web3, and communication tools (Auth.js, Clerk, Solidity, Snyk, Resend)', () => {
      expect(findTechForPackage('next-auth')?.key).toBe('authjs');
      expect(findTechForPackage('@auth/core')?.key).toBe('authjs');
      expect(findTechForFile('auth.config.ts')?.key).toBe('authjs');
      expect(findTechForFile('[...nextauth].ts')?.key).toBe('authjs');
      expect(findTechForFile('auth.ts', { dependencies: new Set(['next-auth']) })?.key).toBe('authjs');
      expect(findTechForFile('auth.ts')?.key).toBe('typescript');

      expect(findTechForPackage('@clerk/nextjs')?.key).toBe('clerk');
      expect(findTechForPackage('@clerk/clerk-react')?.key).toBe('clerk');

      expect(findTechForPackage('hardhat')?.key).toBe('hardhat');
      expect(findTechForPackage('viem')?.key).toBe('viem');
      expect(findTechForFile('ERC20.sol')?.key).toBe('solidity');
      expect(findTechForFile('hardhat.config.ts')?.key).toBe('hardhat');
      expect(findTechForFile('foundry.toml')?.key).toBe('solidity');

      expect(findTechForPackage('snyk')?.key).toBe('snyk');
      expect(findTechForFile('.snyk')?.key).toBe('snyk');

      expect(findTechForPackage('resend')?.key).toBe('resend');
    });

    it('detects Headless CMS & Content Platforms (Sanity, Payload, Strapi, Contentful)', () => {
      expect(findTechForPackage('@sanity/client')?.key).toBe('sanity');
      expect(findTechForPackage('sanity')?.key).toBe('sanity');
      expect(findTechForFile('sanity.config.ts')?.key).toBe('sanity');
      expect(findTechForFile('author.sanity.ts')?.key).toBe('sanity');

      expect(findTechForPackage('payload')?.key).toBe('payload');
      expect(findTechForPackage('@payloadcms/next')?.key).toBe('payload');
      expect(findTechForFile('payload.config.ts')?.key).toBe('payload');

      expect(findTechForPackage('@strapi/strapi')?.key).toBe('strapi');
      expect(findTechForFile('server.ts', { dependencies: new Set(['@strapi/strapi']) })?.key).toBe('strapi');
      expect(findTechForFile('server.ts')?.key).toBe('typescript');

      expect(findTechForPackage('contentful')?.key).toBe('contentful');
    });

    it('detects Search Engines & Vector Databases (Elasticsearch, Meilisearch, Pinecone, ChromaDB, OpenSearch)', () => {
      expect(findTechForPackage('@elastic/elasticsearch')?.key).toBe('elasticsearch');
      expect(findTechForPackage('@opensearch-project/opensearch')?.key).toBe('opensearch');
      expect(findTechForFile('elasticsearch.yml')?.key).toBe('elasticsearch');
      expect(findTechForFile('opensearch.yml')?.key).toBe('opensearch');

      expect(findTechForPackage('meilisearch')?.key).toBe('meilisearch');
      expect(findTechForFile('meilisearch.toml')?.key).toBe('meilisearch');

      expect(findTechForPackage('@pinecone-database/pinecone')?.key).toBe('pinecone');

      expect(findTechForPackage('chromadb')?.key).toBe('chroma');
      expect(findTechForPackage('@qdrant/js-client-rest')?.key).toBe('qdrant');
    });

    it('detects Observability, APM, and Modern Logging (Sentry, OpenTelemetry, Prometheus, Pino)', () => {
      expect(findTechForFile('sentry.client.config.ts')?.key).toBe('sentry');
      expect(findTechForFile('sentry.properties')?.key).toBe('sentry');

      expect(findTechForPackage('@opentelemetry/api')?.key).toBe('opentelemetry');
      expect(findTechForFile('otel-collector-config.yaml')?.key).toBe('opentelemetry');

      expect(findTechForPackage('prom-client')?.key).toBe('prometheus');
      expect(findTechForFile('prometheus.yml')?.key).toBe('prometheus');

      expect(findTechForPackage('pino')?.key).toBe('pino');
      expect(findTechForPackage('winston')?.key).toBe('pino');
    });

    it('detects Modern Serverless, Edge, and App IaC (SST, Serverless Framework, AWS CDK, Cloudflare Wrangler)', () => {
      expect(findTechForFile('wrangler.jsonc')?.key).toBe('cloudflare');

      expect(findTechForPackage('sst')?.key).toBe('sst');
      expect(findTechForFile('sst.config.ts')?.key).toBe('sst');

      expect(findTechForPackage('serverless')?.key).toBe('serverless');
      expect(findTechForFile('serverless.yml')?.key).toBe('serverless');
      expect(findTechForFile('serverless.ts')?.key).toBe('serverless');

      expect(findTechForPackage('aws-cdk-lib')?.key).toBe('awscdk');
      expect(findTechForFile('cdk.json')?.key).toBe('awscdk');
    });

    it('detects Background Queues, Durable Execution & Payments (BullMQ, Temporal, Inngest, Trigger.dev, Stripe)', () => {
      expect(findTechForPackage('bullmq')?.key).toBe('bullmq');
      expect(findTechForFile('email.worker.ts', { dependencies: new Set(['bullmq']) })?.key).toBe('bullmq');
      expect(findTechForFile('email.worker.ts')?.key).toBe('typescript');

      expect(findTechForPackage('@temporalio/workflow')?.key).toBe('temporal');
      expect(findTechForFile('temporal.yaml')?.key).toBe('temporal');
      expect(findTechForFile('order.workflow.ts')?.key).toBe('temporal');

      expect(findTechForPackage('inngest')?.key).toBe('inngest');
      expect(findTechForFile('inngest.config.ts')?.key).toBe('inngest');
      expect(findTechForFile('sync.inngest.ts')?.key).toBe('inngest');

      expect(findTechForPackage('@trigger.dev/sdk')?.key).toBe('triggerdev');
      expect(findTechForFile('trigger.config.ts')?.key).toBe('triggerdev');

      expect(findTechForPackage('stripe')?.key).toBe('stripe');
      expect(findTechForPackage('@stripe/stripe-js')?.key).toBe('stripe');
    });

    it('detects Core JavaScript Utilities & CLI Engines (Lodash, Dotenv, Chalk, Commander, Moment, UUID, SemVer, Cheerio, Chokidar, Ajv)', () => {
      expect(findTechForPackage('lodash')?.key).toBe('lodash');
      expect(findTechForPackage('underscore')?.key).toBe('lodash');

      expect(findTechForPackage('dotenv')?.key).toBe('dotenv');
      expect(findTechForFile('.env')?.key).toBe('dotenv');
      expect(findTechForFile('.env.production')?.key).toBe('dotenv');

      expect(findTechForPackage('chalk')?.key).toBe('chalk');
      expect(findTechForPackage('picocolors')?.key).toBe('chalk');

      expect(findTechForPackage('commander')?.key).toBe('commander');
      expect(findTechForPackage('yargs')?.key).toBe('commander');

      expect(findTechForPackage('moment')?.key).toBe('moment');
      expect(findTechForPackage('date-fns')?.key).toBe('moment');

      expect(findTechForPackage('uuid')?.key).toBe('uuid');
      expect(findTechForPackage('nanoid')?.key).toBe('uuid');

      expect(findTechForPackage('semver')?.key).toBe('semver');
      expect(findTechForPackage('cheerio')?.key).toBe('cheerio');
      expect(findTechForPackage('chokidar')?.key).toBe('chokidar');
      expect(findTechForPackage('ajv')?.key).toBe('ajv');
    });

    it('detects Parsers and Compilers (Terser, Acorn, JSON5)', () => {
      expect(findTechForPackage('terser')?.key).toBe('terser');
      expect(findTechForPackage('terser-webpack-plugin')?.key).toBe('terser');
      expect(findTechForFile('terser.config.js')?.key).toBe('terser');

      expect(findTechForPackage('acorn')?.key).toBe('acorn');
      expect(findTechForPackage('acorn-walk')?.key).toBe('acorn');

      expect(findTechForPackage('json5')?.key).toBe('json5');
      expect(findTechForFile('tsconfig.json5')?.key).toBe('json5');
    });

    it('detects Tier 16 Modern Systems and Functional Languages', () => {
      // Scala
      expect(findTechForFile('Main.scala')?.key).toBe('scala');
      expect(findTechForFile('build.sbt')?.key).toBe('scala');

      // Elixir
      expect(findTechForFile('app.ex')?.key).toBe('elixir');
      expect(findTechForFile('mix.exs')?.key).toBe('elixir');

      // Haskell
      expect(findTechForFile('Main.hs')?.key).toBe('haskell');
      expect(findTechForFile('cabal.project')?.key).toBe('haskell');

      // Clojure
      expect(findTechForFile('core.clj')?.key).toBe('clojure');
      expect(findTechForFile('project.clj')?.key).toBe('clojure');
      expect(findTechForFile('deps.edn')?.key).toBe('clojure');

      // Zig
      expect(findTechForFile('main.zig')?.key).toBe('zig');
      expect(findTechForFile('build.zig')?.key).toBe('zig');

      // Julia
      expect(findTechForFile('analysis.jl')?.key).toBe('julia');
      expect(findTechForFile('Project.toml')?.key).toBe('julia');

      // R
      expect(findTechForFile('script.r')?.key).toBe('r');
      expect(findTechForFile('report.Rmd')?.key).toBe('r');
      expect(findTechForFile('DESCRIPTION')?.key).toBe('r');

      // Nix
      expect(findTechForFile('configuration.nix')?.key).toBe('nix');
      expect(findTechForFile('flake.nix')?.key).toBe('nix');

      // Erlang
      expect(findTechForFile('server.erl')?.key).toBe('erlang');
      expect(findTechForFile('rebar.config')?.key).toBe('erlang');

      // OCaml
      expect(findTechForFile('main.ml')?.key).toBe('ocaml');
      expect(findTechForFile('dune-project')?.key).toBe('ocaml');

      // Perl
      expect(findTechForFile('script.pl')?.key).toBe('perl');
      expect(findTechForFile('cpanfile')?.key).toBe('perl');

      // Groovy
      expect(findTechForFile('App.groovy')?.key).toBe('groovy');
      expect(findTechForFile('script.gvy')?.key).toBe('groovy');
    });

    it('detects Tier 17 Template Engines and Web DSLs', () => {
      // Handlebars
      expect(findTechForPackage('handlebars')?.key).toBe('handlebars');
      expect(findTechForFile('template.hbs')?.key).toBe('handlebars');
      expect(findTechForFile('card.handlebars')?.key).toBe('handlebars');

      // EJS
      expect(findTechForPackage('ejs')?.key).toBe('ejs');
      expect(findTechForFile('index.ejs')?.key).toBe('ejs');

      // Pug
      expect(findTechForPackage('pug')?.key).toBe('pug');
      expect(findTechForFile('layout.pug')?.key).toBe('pug');
      expect(findTechForFile('index.jade')?.key).toBe('pug');

      // Liquid
      expect(findTechForPackage('liquidjs')?.key).toBe('liquid');
      expect(findTechForFile('product.liquid')?.key).toBe('liquid');

      // Jinja
      expect(findTechForPackage('jinja2')?.key).toBe('jinja');
      expect(findTechForFile('template.jinja')?.key).toBe('jinja');
      expect(findTechForFile('base.j2')?.key).toBe('jinja');

      // Mustache
      expect(findTechForPackage('mustache')?.key).toBe('mustache');
      expect(findTechForFile('view.mustache')?.key).toBe('mustache');

      // Nunjucks
      expect(findTechForPackage('nunjucks')?.key).toBe('nunjucks');
      expect(findTechForFile('page.njk')?.key).toBe('nunjucks');

      // Blade
      expect(findTechForPackage('blade')?.key).toBe('blade');
      expect(findTechForFile('component.blade')?.key).toBe('blade');

      // Twig
      expect(findTechForPackage('twig')?.key).toBe('twig');
      expect(findTechForFile('email.twig')?.key).toBe('twig');
    });

    it('detects Tier 18 Modern Config Formats and Data DSLs', () => {
      // TOML
      expect(findTechForPackage('toml')?.key).toBe('toml');
      expect(findTechForPackage('@iarna/toml')?.key).toBe('toml');
      expect(findTechForFile('config.toml')?.key).toBe('toml');

      // HCL
      expect(findTechForFile('terragrunt.hcl')?.key).toBe('hcl');

      // Jsonnet
      expect(findTechForPackage('@google/jsonnet')?.key).toBe('jsonnet');
      expect(findTechForFile('grafana.jsonnet')?.key).toBe('jsonnet');
      expect(findTechForFile('utils.libsonnet')?.key).toBe('jsonnet');

      // CUE
      expect(findTechForFile('schema.cue')?.key).toBe('cue');

      // Dhall
      expect(findTechForFile('package.dhall')?.key).toBe('dhall');

      // KDL
      expect(findTechForPackage('kdljs')?.key).toBe('kdl');
      expect(findTechForFile('layout.kdl')?.key).toBe('kdl');

      // Mermaid
      expect(findTechForPackage('mermaid')?.key).toBe('mermaid');
      expect(findTechForFile('architecture.mmd')?.key).toBe('mermaid');
      expect(findTechForFile('flowchart.mermaid')?.key).toBe('mermaid');
    });

    it('detects Tier 19 Shells, Automation, and Scripting', () => {
      // PowerShell
      expect(findTechForFile('setup.ps1')?.key).toBe('powershell');
      expect(findTechForFile('module.psm1')?.key).toBe('powershell');

      // AppleScript
      expect(findTechForFile('automator.applescript')?.key).toBe('applescript');
      expect(findTechForFile('dialog.scpt')?.key).toBe('applescript');

      // AutoHotkey
      expect(findTechForFile('hotkeys.ahk')?.key).toBe('autohotkey');

      // Fish Shell
      expect(findTechForFile('config.fish')?.key).toBe('fish');

      // Batch / CMD
      expect(findTechForFile('build.bat')?.key).toBe('batch');
      expect(findTechForFile('run.cmd')?.key).toBe('batch');

      // AWK
      expect(findTechForFile('process.awk')?.key).toBe('awk');

      // jq
      expect(findTechForPackage('node-jq')?.key).toBe('jq');
      expect(findTechForFile('filter.jq')?.key).toBe('jq');
    });

    it('detects Tier 20 Shaders, GPU, WebAssembly, and Low-Level formats', () => {
      // WebAssembly / WAT
      expect(findTechForPackage('webassembly')?.key).toBe('webassembly');
      expect(findTechForFile('module.wasm')?.key).toBe('webassembly');
      expect(findTechForFile('module.wat')?.key).toBe('webassembly');

      // WGSL
      expect(findTechForFile('shader.wgsl')?.key).toBe('wgsl');

      // GLSL
      expect(findTechForFile('mesh.glsl')?.key).toBe('glsl');
      expect(findTechForFile('vertex.vert')?.key).toBe('glsl');
      expect(findTechForFile('fragment.frag')?.key).toBe('glsl');

      // HLSL
      expect(findTechForFile('render.hlsl')?.key).toBe('hlsl');
      expect(findTechForFile('effect.fx')?.key).toBe('hlsl');

      // CUDA
      expect(findTechForFile('kernel.cu')?.key).toBe('cuda');
      expect(findTechForFile('kernel.cuh')?.key).toBe('cuda');

      // OpenCL
      expect(findTechForFile('compute.cl')?.key).toBe('opencl');

      // LLVM IR
      expect(findTechForFile('output.ll')?.key).toBe('llvm');
    });

    it('detects Tier 21 Data Science, Math, and Statistics formats', () => {
      // MATLAB
      expect(findTechForFile('simulation.m')?.key).toBe('matlab');
      expect(findTechForFile('dataset.mat')?.key).toBe('matlab');
      expect(findTechForFile('plot.fig')?.key).toBe('matlab');

      // GNU Octave
      expect(findTechForFile('analysis.octave')?.key).toBe('octave');

      // Mathematica
      expect(findTechForFile('notebook.nb')?.key).toBe('mathematica');
      expect(findTechForFile('script.wl')?.key).toBe('mathematica');
      expect(findTechForFile('run.wls')?.key).toBe('mathematica');

      // SAS
      expect(findTechForFile('model.sas')?.key).toBe('sas');
      expect(findTechForFile('survey.sas7bdat')?.key).toBe('sas');

      // Stata
      expect(findTechForFile('script.do')?.key).toBe('stata');
      expect(findTechForFile('helper.ado')?.key).toBe('stata');
      expect(findTechForFile('data.dta')?.key).toBe('stata');

      // SPSS
      expect(findTechForFile('syntax.sps')?.key).toBe('spss');
      expect(findTechForFile('sample.sav')?.key).toBe('spss');
    });

    it('detects Tier 22 Classical, Historical, and Enterprise Legacy languages', () => {
      // COBOL
      expect(findTechForFile('payroll.cbl')?.key).toBe('cobol');
      expect(findTechForFile('record.cpy')?.key).toBe('cobol');

      // Fortran
      expect(findTechForFile('computation.f90')?.key).toBe('fortran');
      expect(findTechForFile('matrix.f')?.key).toBe('fortran');

      // Pascal
      expect(findTechForFile('program.pas')?.key).toBe('pascal');

      // Ada
      expect(findTechForFile('package.adb')?.key).toBe('ada');
      expect(findTechForFile('spec.ads')?.key).toBe('ada');

      // Delphi
      expect(findTechForFile('project.dpr')?.key).toBe('delphi');

      // Visual Basic
      expect(findTechForFile('module.vb')?.key).toBe('visualbasic');
      expect(findTechForFile('script.vbs')?.key).toBe('visualbasic');

      // Common Lisp
      expect(findTechForFile('macros.lisp')?.key).toBe('commonlisp');
      expect(findTechForFile('core.lsp')?.key).toBe('commonlisp');

      // Racket / Scheme
      expect(findTechForFile('interpreter.rkt')?.key).toBe('racket');
      expect(findTechForFile('sicp.scm')?.key).toBe('racket');
    });

    it('detects Tier 23 Hardware Description Languages and Game Dev formats', () => {
      // Verilog
      expect(findTechForFile('alu.v')?.key).toBe('verilog');
      expect(findTechForFile('header.vh')?.key).toBe('verilog');

      // SystemVerilog
      expect(findTechForFile('testbench.sv')?.key).toBe('systemverilog');
      expect(findTechForFile('defs.svh')?.key).toBe('systemverilog');

      // VHDL
      expect(findTechForFile('cpu.vhd')?.key).toBe('vhdl');
      expect(findTechForFile('core.vhdl')?.key).toBe('vhdl');

      // GDScript
      expect(findTechForFile('player.gd')?.key).toBe('gdscript');
      expect(findTechForFile('project.godot')?.key).toBe('godot');

      // UnrealScript
      expect(findTechForFile('Weapon.uc')?.key).toBe('unrealscript');

      // Ren'Py
      expect(findTechForFile('script.rpy')?.key).toBe('renpy');
      expect(findTechForFile('options.rpyc')?.key).toBe('renpy');

      // ActionScript
      expect(findTechForFile('Main.as')?.key).toBe('actionscript');
    });

    it('detects Tier 24 Web3, Smart Contracts & Zero-Knowledge DSLs', () => {
      // Vyper
      expect(findTechForPackage('vyper')?.key).toBe('vyper');
      expect(findTechForFile('vault.vy')?.key).toBe('vyper');
      expect(findTechForFile('token.vpy')?.key).toBe('vyper');

      // Cairo
      expect(findTechForPackage('starknet')?.key).toBe('cairo');
      expect(findTechForFile('account.cairo')?.key).toBe('cairo');

      // Move
      expect(findTechForFile('coin.move')?.key).toBe('move');
      expect(findTechForFile('Move.toml')?.key).toBe('move');

      // Circom
      expect(findTechForPackage('snarkjs')?.key).toBe('circom');
      expect(findTechForFile('multiplier2.circom')?.key).toBe('circom');

      // Yul
      expect(findTechForFile('assembly.yul')?.key).toBe('yul');

      // Noir
      expect(findTechForFile('main.nr')?.key).toBe('noir');
      expect(findTechForFile('Nargo.toml')?.key).toBe('noir');
    });

    it('detects Tier 25 Policy as Code and Modern Analytics Query DSLs', () => {
      // Rego (OPA)
      expect(findTechForPackage('@open-policy-agent/opa')?.key).toBe('rego');
      expect(findTechForFile('authz.rego')?.key).toBe('rego');

      // Cedar Policy
      expect(findTechForFile('policies.cedar')?.key).toBe('cedar');

      // PRQL
      expect(findTechForPackage('prql-js')?.key).toBe('prql');
      expect(findTechForFile('query.prql')?.key).toBe('prql');

      // Malloy
      expect(findTechForPackage('@malloydata/malloy')?.key).toBe('malloy');
      expect(findTechForFile('models.malloy')?.key).toBe('malloy');
      expect(findTechForFile('analysis.malloynb')?.key).toBe('malloy');

      // KQL (Kusto)
      expect(findTechForFile('metrics.kql')?.key).toBe('kql');
      expect(findTechForFile('logs.csl')?.key).toBe('kql');

      // EdgeQL / Gel
      expect(findTechForPackage('edgedb')?.key).toBe('edgeql');
      expect(findTechForPackage('gel')?.key).toBe('edgeql');
      expect(findTechForFile('schema.esdl')?.key).toBe('edgeql');
      expect(findTechForFile('query.edgeql')?.key).toBe('edgeql');
    });

    it('detects Tier 26 Modern Alternative Shells and Scripting Environments', () => {
      // Nushell
      expect(findTechForFile('script.nu')?.key).toBe('nushell');
      expect(findTechForFile('config.nu')?.key).toBe('nushell');
      expect(findTechForFile('env.nu')?.key).toBe('nushell');

      // Elvish
      expect(findTechForFile('script.elv')?.key).toBe('elvish');
      expect(findTechForFile('rc.elv')?.key).toBe('elvish');

      // Xonsh
      expect(findTechForFile('pipeline.xsh')?.key).toBe('xonsh');
      expect(findTechForFile('.xonshrc')?.key).toBe('xonsh');

      // Raku
      expect(findTechForFile('script.raku')?.key).toBe('raku');
      expect(findTechForFile('Module.rakumod')?.key).toBe('raku');
      expect(findTechForFile('legacy.p6')?.key).toBe('raku');
      expect(findTechForFile('META6.json')?.key).toBe('raku');

      // Expect
      expect(findTechForFile('auto-ssh.exp')?.key).toBe('expect');

      // Hack
      expect(findTechForFile('server.hack')?.key).toBe('hack');
      expect(findTechForFile('helper.hh')?.key).toBe('hack');
      expect(findTechForFile('.hhconfig')?.key).toBe('hack');
    });

    it('detects Tier 27 Enterprise JVM & Web/App Formats', () => {
      // JSP
      expect(findTechForFile('index.jsp')?.key).toBe('jsp');
      expect(findTechForFile('view.jspx')?.key).toBe('jsp');

      // GSP
      expect(findTechForFile('template.gsp')?.key).toBe('gsp');

      // JSF
      expect(findTechForFile('login.faces')?.key).toBe('jsf');
      expect(findTechForFile('faces-config.xml')?.key).toBe('jsf');

      // MXML / Flex
      expect(findTechForFile('App.mxml')?.key).toBe('mxml');
      expect(findTechForFile('library.fxp')?.key).toBe('mxml');

      // PowerBuilder
      expect(findTechForFile('app.pbl')?.key).toBe('powerbuilder');
      expect(findTechForFile('window.srw')?.key).toBe('powerbuilder');
      expect(findTechForFile('report.srd')?.key).toBe('powerbuilder');

      // ColdFusion
      expect(findTechForFile('User.cfc')?.key).toBe('coldfusion');
      expect(findTechForFile('index.cfm')?.key).toBe('coldfusion');
    });

    it('detects Tier 28 Logic Programming, Declarative DSLs & Telecommunications', () => {
      // Soufflé
      expect(findTechForFile('analysis.dl')?.key).toBe('souffle');

      // Logica
      expect(findTechForFile('query.l')?.key).toBe('logica');
      expect(findTechForFile('rules.logica')?.key).toBe('logica');

      // Flix
      expect(findTechForFile('main.flix')?.key).toBe('flix');
      expect(findTechForFile('flix.toml')?.key).toBe('flix');

      // ASN.1
      expect(findTechForFile('protocol.asn')?.key).toBe('asn1');
      expect(findTechForFile('schema.asn1')?.key).toBe('asn1');

      // TTCN-3
      expect(findTechForFile('test_suite.ttcn')?.key).toBe('ttcn3');
      expect(findTechForFile('test_suite.ttcn3')?.key).toBe('ttcn3');
      expect(findTechForFile('preprocessed.ttcnpp')?.key).toBe('ttcn3');

      // Zephir
      expect(findTechForFile('router.zep')?.key).toBe('zephir');
    });

    it('detects Tier 29 Network OS, Routing & Infrastructure Configurations', () => {
      // MikroTik RouterOS
      expect(findTechForFile('firewall.rsc')?.key).toBe('routeros');

      // VyOS
      expect(findTechForFile('config.boot')?.key).toBe('vyos');

      // OpenWrt
      expect(findTechForFile('feeds.conf')?.key).toBe('openwrt');
      expect(findTechForFile('feeds.conf.default')?.key).toBe('openwrt');
      expect(findTechForFile('network.uci')?.key).toBe('openwrt');

      // FRRouting
      expect(findTechForFile('frr.conf')?.key).toBe('frr');
      expect(findTechForFile('vtysh.conf')?.key).toBe('frr');
      expect(findTechForFile('daemons')?.key).toBe('frr');

      // Logstash
      expect(findTechForFile('logstash.conf')?.key).toBe('logstash');
      expect(findTechForFile('pipelines.yml')?.key).toBe('logstash');

      // OpenEdge ABL
      expect(findTechForFile('customer.abl')?.key).toBe('openedge');
      expect(findTechForFile('order.p')?.key).toBe('openedge');
    });

    it('detects Tier 30 Formal Verification, Theorem Provers & Model Checking', () => {
      // Lean 4
      expect(findTechForFile('Theorem.lean')?.key).toBe('lean');
      expect(findTechForFile('lakefile.lean')?.key).toBe('lean');
      expect(findTechForFile('lean-toolchain')?.key).toBe('lean');

      // Isabelle / HOL
      expect(findTechForFile('Main.thy')?.key).toBe('isabelle');
      expect(findTechForFile('ROOT')?.key).toBe('isabelle');
      expect(findTechForFile('ROOTS')?.key).toBe('isabelle');

      // Agda
      expect(findTechForFile('Data.agda')?.key).toBe('agda');
      expect(findTechForFile('Literate.lagda')?.key).toBe('agda');
      expect(findTechForFile('agda-lib')?.key).toBe('agda');

      // Idris
      expect(findTechForFile('Main.idr')?.key).toBe('idris');
      expect(findTechForFile('Main.lidr')?.key).toBe('idris');
      expect(findTechForFile('package.ipkg')?.key).toBe('idris');

      // Promela / Spin
      expect(findTechForFile('protocol.pml')?.key).toBe('promela');
      expect(findTechForFile('mutual_exclusion.promela')?.key).toBe('promela');

      // Coq
      expect(findTechForFile('_CoqProject')?.key).toBe('coq');
      expect(findTechForFile('proof.coq')?.key).toBe('coq');
    });

    it('detects Tier 31 Heterogeneous Compute, GPGPU & Parallel Languages', () => {
      // Apple Metal
      expect(findTechForFile('Shader.metal')?.key).toBe('metal');
      expect(findTechForFile('kernel.air')?.key).toBe('metal');

      // SYCL
      expect(findTechForFile('parallel.sycl')?.key).toBe('sycl');

      // AMD HIP
      expect(findTechForFile('vector_add.hip')?.key).toBe('hip');

      // SPIR-V
      expect(findTechForFile('shader.spv')?.key).toBe('spirv');
      expect(findTechForFile('compute.spirv')?.key).toBe('spirv');

      // Cilk
      expect(findTechForFile('fib.cilk')?.key).toBe('cilk');
      expect(findTechForFile('spawn.cilkh')?.key).toBe('cilk');

      // Kokkos
      expect(findTechForFile('algorithm.kokkos')?.key).toBe('kokkos');
      expect(findTechForFile('kokkos.cmake')?.key).toBe('kokkos');
    });

    it('detects Tier 32 Audio DSP, Computer Music & Algorithmic Composition', () => {
      // Faust DSP
      expect(findTechForFile('synth.dsp')?.key).toBe('faust');

      // SuperCollider
      expect(findTechForFile('patch.scd')?.key).toBe('supercollider');

      // Csound
      expect(findTechForFile('piece.csd')?.key).toBe('csound');
      expect(findTechForFile('instruments.orc')?.key).toBe('csound');
      expect(findTechForFile('score.sco')?.key).toBe('csound');

      // ChucK
      expect(findTechForFile('melody.ck')?.key).toBe('chuck');

      // Pure Data
      expect(findTechForFile('main.pd')?.key).toBe('puredata');

      // Max/MSP
      expect(findTechForFile('patch.maxpat')?.key).toBe('maxmsp');
      expect(findTechForFile('help.maxhelp')?.key).toBe('maxmsp');
    });

    it('detects Tier 33 Network Automation, Daemons & Orchestration', () => {
      // BIRD Routing
      expect(findTechForFile('bird.conf')?.key).toBe('bird');
      expect(findTechForFile('bird6.conf')?.key).toBe('bird');

      // Netmiko
      expect(findTechForPackage('netmiko')?.key).toBe('netmiko');

      // NAPALM
      expect(findTechForPackage('napalm')?.key).toBe('napalm');

      // Nornir
      expect(findTechForPackage('nornir')?.key).toBe('nornir');
      expect(findTechForPackage('nornir-core')?.key).toBe('nornir');
      expect(findTechForFile('nornir.yaml')?.key).toBe('nornir');
      expect(findTechForFile('nornir.yml')?.key).toBe('nornir');

      // Scrapli
      expect(findTechForPackage('scrapli')?.key).toBe('scrapli');

      // RANCID
      expect(findTechForFile('rancid.conf')?.key).toBe('rancid');
      expect(findTechForFile('router.db')?.key).toBe('rancid');
    });

    it('detects Tier 34 Parallel, Reactive & High-Performance Dialects', () => {
      // Chapel
      expect(findTechForFile('main.chpl')?.key).toBe('chapel');
      expect(findTechForFile('Mason.toml')?.key).toBe('chapel');

      // Unified Parallel C
      expect(findTechForFile('matrix.upc')?.key).toBe('upc');

      // Coarray Fortran
      expect(findTechForFile('sim.caf')?.key).toBe('coarrayfortran');

      // Lustre
      expect(findTechForFile('controller.lus')?.key).toBe('lustre');
      expect(findTechForFile('node.lustre')?.key).toBe('lustre');

      // Esterel
      expect(findTechForFile('reactive.strl')?.key).toBe('esterel');
      expect(findTechForFile('module.esterel')?.key).toBe('esterel');

      // SISAL
      expect(findTechForFile('graph.sisal')?.key).toBe('sisal');
      expect(findTechForFile('compute.sis')?.key).toBe('sisal');
    });

    it('detects Tier 35 Network Programmability, Verification & Smart Contract DSLs', () => {
      // P4
      expect(findTechForFile('switch.p4')?.key).toBe('p4');
      expect(findTechForFile('p4app.json')?.key).toBe('p4');

      // Sway
      expect(findTechForFile('contract.sw')?.key).toBe('sway');
      expect(findTechForFile('forc.toml')?.key).toBe('sway');

      // Aiken
      expect(findTechForFile('validator.ak')?.key).toBe('aiken');
      expect(findTechForFile('aiken.toml')?.key).toBe('aiken');
      expect(findTechForPackage('@aiken-lang')?.key).toBe('aiken');

      // WIT
      expect(findTechForFile('types.wit')?.key).toBe('wit');

      // F*
      expect(findTechForFile('Proof.fst')?.key).toBe('fstar');
      expect(findTechForFile('Interface.fsti')?.key).toBe('fstar');

      // Cryptol
      expect(findTechForFile('cipher.cry')?.key).toBe('cryptol');
      expect(findTechForFile('spec.cryptol')?.key).toBe('cryptol');
    });

    it('detects Tier 36 Smart Contract & Privacy/ZK DSLs', () => {
      // Clarity
      expect(findTechForFile('contract.clar')?.key).toBe('clarity');
      expect(findTechForFile('Clarinet.toml')?.key).toBe('clarity');
      expect(findTechForPackage('@stacks/transactions')?.key).toBe('clarity');

      // Cadence
      expect(findTechForFile('nft.cdc')?.key).toBe('cadence');
      expect(findTechForFile('flow.json')?.key).toBe('cadence');
      expect(findTechForPackage('@onflow/fcl')?.key).toBe('cadence');

      // Pact
      expect(findTechForFile('token.pact')?.key).toBe('pact');
      expect(findTechForFile('pact.yaml')?.key).toBe('pact');
      expect(findTechForFile('pact.json')?.key).toBe('pact');
      expect(findTechForPackage('@kadena/client')?.key).toBe('pact');

      // Daml
      expect(findTechForFile('Asset.daml')?.key).toBe('daml');
      expect(findTechForFile('daml.yaml')?.key).toBe('daml');
      expect(findTechForPackage('@daml/types')?.key).toBe('daml');

      // Leo
      expect(findTechForFile('main.leo')?.key).toBe('leo');
      expect(findTechForFile('program.json')?.key).toBe('leo');
      expect(findTechForPackage('@aleohq/sdk')?.key).toBe('leo');

      // Kind
      expect(findTechForFile('Book.kind')?.key).toBe('kind');
      expect(findTechForFile('Main.kind2')?.key).toBe('kind');
      expect(findTechForFile('kind.json')?.key).toBe('kind');
      expect(findTechForPackage('kind-lang')?.key).toBe('kind');
    });

    it('detects Tier 37 Formal Rewrite, Algebraic & Substrate Languages', () => {
      // Hoon
      expect(findTechForFile('app.hoon')?.key).toBe('hoon');
      expect(findTechForFile('desk.docket')?.key).toBe('hoon');
      expect(findTechForFile('desk.ship')?.key).toBe('hoon');

      // K Framework
      expect(findTechForFile('semantics.k')?.key).toBe('kframework');
      expect(findTechForFile('k.json')?.key).toBe('kframework');

      // Maude
      expect(findTechForFile('spec.maude')?.key).toBe('maude');
      expect(findTechForFile('theory.fm')?.key).toBe('maude');

      // Mizar
      expect(findTechForFile('tarski.miz')?.key).toBe('mizar');
      expect(findTechForFile('hidden.voc')?.key).toBe('mizar');
      expect(findTechForFile('environ.miz')?.key).toBe('mizar');

      // Metamath
      expect(findTechForFile('set.mm')?.key).toBe('metamath');

      // Twelf
      expect(findTechForFile('cps.elf')?.key).toBe('twelf');
      expect(findTechForFile('sources.cfg')?.key).toBe('twelf');
    });

    it('detects Tier 38 Rust Systems, Metaprogramming & Modern Parsers', () => {
      // Slint
      expect(findTechForFile('ui.slint')?.key).toBe('slint');
      expect(findTechForFile('Slint.toml')?.key).toBe('slint');
      expect(findTechForPackage('slint-ui')?.key).toBe('slint');
      expect(findTechForPackage('@slint-ui')?.key).toBe('slint');

      // LALRPOP
      expect(findTechForFile('parser.lalrpop')?.key).toBe('lalrpop');
      expect(findTechForFile('lalrpop.toml')?.key).toBe('lalrpop');
      expect(findTechForPackage('lalrpop')?.key).toBe('lalrpop');

      // Pest
      expect(findTechForFile('grammar.pest')?.key).toBe('pest');
      expect(findTechForPackage('pest')?.key).toBe('pest');
      expect(findTechForPackage('pest_derive')?.key).toBe('pest');

      // Cranelift
      expect(findTechForFile('function.clif')?.key).toBe('cranelift');
      expect(findTechForPackage('cranelift')?.key).toBe('cranelift');
      expect(findTechForPackage('cranelift-codegen')?.key).toBe('cranelift');

      // Bevy
      expect(findTechForFile('game.bevy')?.key).toBe('bevy');
      expect(findTechForFile('bevy.toml')?.key).toBe('bevy');
      expect(findTechForPackage('bevy')?.key).toBe('bevy');
      expect(findTechForPackage('bevy_ecs')?.key).toBe('bevy');

      // Axum
      expect(findTechForFile('axum.toml')?.key).toBe('axum');
      expect(findTechForPackage('axum')?.key).toBe('axum');
      expect(findTechForPackage('axum-core')?.key).toBe('axum');
    });

    it('detects Tier 39 Algebraic Effects & Data-Parallel Languages', () => {
      // Koka
      expect(findTechForFile('main.kk')?.key).toBe('koka');
      expect(findTechForFile('koka.json')?.key).toBe('koka');
      expect(findTechForPackage('koka')?.key).toBe('koka');

      // Futhark
      expect(findTechForFile('mandelbrot.fut')?.key).toBe('futhark');
      expect(findTechForFile('futhark.pkg')?.key).toBe('futhark');
      expect(findTechForPackage('futhark')?.key).toBe('futhark');

      // Melange
      expect(findTechForFile('melange.emit')?.key).toBe('melange');
      expect(findTechForPackage('melange')?.key).toBe('melange');
      expect(findTechForPackage('@opam/melange')?.key).toBe('melange');

      // Ur/Web
      expect(findTechForFile('app.ur')?.key).toBe('urweb');
      expect(findTechForFile('app.urs')?.key).toBe('urweb');
      expect(findTechForFile('app.urp')?.key).toBe('urweb');

      // Links
      expect(findTechForFile('web.links')?.key).toBe('links');

      // Eff
      expect(findTechForFile('state.eff')?.key).toBe('eff');
    });

    it('detects Tier 40 Rust Web Frameworks, Native GUI & Game Engines', () => {
      // Rocket
      expect(findTechForFile('Rocket.toml')?.key).toBe('rocket');
      expect(findTechForFile('rocket.toml')?.key).toBe('rocket');
      expect(findTechForPackage('rocket')?.key).toBe('rocket');
      expect(findTechForPackage('rocket_codegen')?.key).toBe('rocket');

      // Actix
      expect(findTechForPackage('actix')?.key).toBe('actix');
      expect(findTechForPackage('actix-web')?.key).toBe('actix');
      expect(findTechForPackage('actix-rt')?.key).toBe('actix');

      // Eframe / Egui
      expect(findTechForPackage('eframe')?.key).toBe('eframe');
      expect(findTechForPackage('egui')?.key).toBe('eframe');
      expect(findTechForPackage('egui_glow')?.key).toBe('eframe');

      // Iced
      expect(findTechForPackage('iced')?.key).toBe('iced');
      expect(findTechForPackage('iced_native')?.key).toBe('iced');

      // Fyrox
      expect(findTechForFile('fyrox.toml')?.key).toBe('fyrox');
      expect(findTechForFile('Fyrox.toml')?.key).toBe('fyrox');
      expect(findTechForPackage('fyrox')?.key).toBe('fyrox');
      expect(findTechForPackage('fyrox-core')?.key).toBe('fyrox');

      // Ggez
      expect(findTechForPackage('ggez')?.key).toBe('ggez');
      expect(findTechForPackage('ggez-goodies')?.key).toBe('ggez');
    });

    it('detects Tier 41 Modern Parser Combinators, Grammars & AST Engines', () => {
      // Nom
      expect(findTechForPackage('nom')?.key).toBe('nom');
      expect(findTechForPackage('nom_locate')?.key).toBe('nom');
      expect(findTechForPackage('nom-supreme')?.key).toBe('nom');

      // Chumsky
      expect(findTechForPackage('chumsky')?.key).toBe('chumsky');

      // Winnow
      expect(findTechForPackage('winnow')?.key).toBe('winnow');

      // Combine
      expect(findTechForPackage('combine')?.key).toBe('combine');

      // Bison
      expect(findTechForFile('parser.y')?.key).toBe('bison');
      expect(findTechForFile('grammar.yy')?.key).toBe('bison');
      expect(findTechForPackage('bison')?.key).toBe('bison');
      expect(findTechForPackage('bison-sys')?.key).toBe('bison');

      // ANTLR
      expect(findTechForFile('Lexer.g4')?.key).toBe('antlr');
      expect(findTechForFile('Parser.g4')?.key).toBe('antlr');
      expect(findTechForPackage('antlr4')?.key).toBe('antlr');
      expect(findTechForPackage('antlr4-rust')?.key).toBe('antlr');
      expect(findTechForPackage('antlr4ts')?.key).toBe('antlr');
    });

    it('detects Tier 42 Zero-Knowledge Cryptography, zk-SNARKs & EVM Low-Level', () => {
      // Huff
      expect(findTechForFile('Contract.huff')?.key).toBe('huff');
      expect(findTechForFile('huff.config.json')?.key).toBe('huff');
      expect(findTechForPackage('huff-cli')?.key).toBe('huff');
      expect(findTechForPackage('foundry-huff')?.key).toBe('huff');

      // ZoKrates
      expect(findTechForFile('root.zok')?.key).toBe('zokrates');
      expect(findTechForPackage('zokrates-js')?.key).toBe('zokrates');
      expect(findTechForPackage('zokrates-core')?.key).toBe('zokrates');

      // Halo2
      expect(findTechForPackage('halo2_proofs')?.key).toBe('halo2');
      expect(findTechForPackage('halo2')?.key).toBe('halo2');
      expect(findTechForPackage('halo2curves')?.key).toBe('halo2');

      // Arkworks
      expect(findTechForPackage('ark-std')?.key).toBe('arkworks');
      expect(findTechForPackage('ark-ff')?.key).toBe('arkworks');
      expect(findTechForPackage('ark-groth16')?.key).toBe('arkworks');

      // Plonky2
      expect(findTechForPackage('plonky2')?.key).toBe('plonky2');
      expect(findTechForPackage('plonky2_field')?.key).toBe('plonky2');
      expect(findTechForPackage('plonky2_evm')?.key).toBe('plonky2');

      // Lurk
      expect(findTechForFile('fibonacci.lurk')?.key).toBe('lurk');
      expect(findTechForPackage('lurk-rs')?.key).toBe('lurk');
    });

    it('detects Tier 43 Formal Verification, Model Checkers & Theorem Provers', () => {
      // Promela (verified from earlier tier)
      expect(findTechForFile('protocol.pml')?.key).toBe('promela');
      expect(findTechForFile('system.promela')?.key).toBe('promela');

      // UPPAAL
      expect(findTechForFile('model.uppaal')?.key).toBe('uppaal');
      expect(findTechForFile('query.q')?.key).toBe('uppaal');
      expect(findTechForFile('verifyta')?.key).toBe('uppaal');

      // NuSMV
      expect(findTechForFile('counter.smv')?.key).toBe('nusmv');
      expect(findTechForFile('NuSMV.conf')?.key).toBe('nusmv');

      // ACL2
      expect(findTechForFile('theorem.acl2')?.key).toBe('acl2');
      expect(findTechForPackage('acl2')?.key).toBe('acl2');

      // PVS
      expect(findTechForFile('analysis.pvs')?.key).toBe('pvs');

      // HOL Light
      expect(findTechForFile('proof.hl')?.key).toBe('hollight');

      // Arend
      expect(findTechForFile('Algebra.ard')?.key).toBe('arend');
      expect(findTechForFile('arend.yaml')?.key).toBe('arend');
    });

    it('detects Tier 44: Typed Web & JavaScript Transpilers / Alt-JS', () => {
      // Flow
      expect(findTechForFile('types.flow')?.key).toBe('flow');
      expect(findTechForFile('.flowconfig')?.key).toBe('flow');
      expect(findTechForPackage('flow-bin')?.key).toBe('flow');
      expect(findTechForPackage('flow-typed')?.key).toBe('flow');

      // Js_of_ocaml
      expect(findTechForPackage('js_of_ocaml')?.key).toBe('jsofocaml');
      expect(findTechForPackage('js_of_ocaml-compiler')?.key).toBe('jsofocaml');
      expect(findTechForPackage('js_of_ocaml-ppx')?.key).toBe('jsofocaml');

      // BuckleScript
      expect(findTechForFile('bsconfig.json')?.key).toBe('bucklescript');
      expect(findTechForPackage('bs-platform')?.key).toBe('bucklescript');

      // Asm.js
      expect(findTechForFile('fast_math.asmjs')?.key).toBe('asmjs');
      expect(findTechForPackage('asmjs')?.key).toBe('asmjs');
      expect(findTechForPackage('asm.js')?.key).toBe('asmjs');

      // GWT
      expect(findTechForFile('App.gwt.xml')?.key).toBe('gwt');
      expect(findTechForPackage('gwt')?.key).toBe('gwt');

      // Vaadin
      expect(findTechForPackage('@vaadin/router')?.key).toBe('vaadin');
      expect(findTechForPackage('@vaadin/vaadin')?.key).toBe('vaadin');
      expect(findTechForPackage('vaadin')?.key).toBe('vaadin');
    });

    it('detects Tier 45: Alternative Python & Ruby Runtimes / Compilers', () => {
      // PyPy
      expect(findTechForFile('pypy')?.key).toBe('pypy');
      expect(findTechForFile('pypy3')?.key).toBe('pypy');
      expect(findTechForPackage('pypy')?.key).toBe('pypy');
      expect(findTechForPackage('pypy3')?.key).toBe('pypy');

      // Jython
      expect(findTechForFile('jython')?.key).toBe('jython');
      expect(findTechForFile('jython.jar')?.key).toBe('jython');
      expect(findTechForPackage('jython')?.key).toBe('jython');

      // IronPython
      expect(findTechForFile('ipy.exe')?.key).toBe('ironpython');
      expect(findTechForFile('ipy64.exe')?.key).toBe('ironpython');
      expect(findTechForPackage('ironpython')?.key).toBe('ironpython');
      expect(findTechForPackage('ironpython3')?.key).toBe('ironpython');

      // JRuby
      expect(findTechForFile('.jrubyrc')?.key).toBe('jruby');
      expect(findTechForFile('jruby.bat')?.key).toBe('jruby');
      expect(findTechForPackage('jruby')?.key).toBe('jruby');
      expect(findTechForPackage('jruby-jars')?.key).toBe('jruby');

      // TruffleRuby
      expect(findTechForFile('truffleruby')?.key).toBe('truffleruby');
      expect(findTechForPackage('truffleruby')?.key).toBe('truffleruby');

      // Cython
      expect(findTechForFile('fast_ops.pyx')?.key).toBe('cython');
      expect(findTechForFile('types.pxd')?.key).toBe('cython');
      expect(findTechForFile('inline.pxi')?.key).toBe('cython');
      expect(findTechForPackage('cython')?.key).toBe('cython');
      expect(findTechForPackage('Cython')?.key).toBe('cython');
    });

    it('detects Tier 46: Functional Lisp / Scheme / Dialects & Ecosystems', () => {
      // ClojureScript
      expect(findTechForFile('core.cljs')?.key).toBe('clojurescript');
      expect(findTechForPackage('clojurescript')?.key).toBe('clojurescript');

      // Fennel
      expect(findTechForFile('init.fnl')?.key).toBe('fennel');
      expect(findTechForPackage('fennel')?.key).toBe('fennel');

      // Janet
      expect(findTechForFile('main.janet')?.key).toBe('janet');
      expect(findTechForFile('project.janet')?.key).toBe('janet');
      expect(findTechForPackage('jpm')?.key).toBe('janet');

      // Hy
      expect(findTechForFile('script.hy')?.key).toBe('hy');
      expect(findTechForPackage('hy')?.key).toBe('hy');

      // GNU Guile
      expect(findTechForFile('guile')?.key).toBe('guile');
      expect(findTechForFile('guile.scm')?.key).toBe('guile');
      expect(findTechForPackage('guile')?.key).toBe('guile');

      // Chicken Scheme
      expect(findTechForFile('crypto.egg')?.key).toBe('chicken');
      expect(findTechForPackage('chicken')?.key).toBe('chicken');
    });

    it('detects Tier 47: Modern Static Site Generators & Headless Publishing Platforms', () => {
      // Docusaurus
      expect(findTechForFile('docusaurus.config.js')?.key).toBe('docusaurus');
      expect(findTechForFile('docusaurus.config.ts')?.key).toBe('docusaurus');
      expect(findTechForPackage('@docusaurus/core')?.key).toBe('docusaurus');
      expect(findTechForPackage('docusaurus')?.key).toBe('docusaurus');

      // Zola
      expect(findTechForFile('zola.toml')?.key).toBe('zola');
      expect(findTechForPackage('zola')?.key).toBe('zola');

      // Pelican
      expect(findTechForFile('pelicanconf.py')?.key).toBe('pelican');
      expect(findTechForFile('publishconf.py')?.key).toBe('pelican');
      expect(findTechForPackage('pelican')?.key).toBe('pelican');

      // MkDocs
      expect(findTechForFile('mkdocs.yml')?.key).toBe('mkdocs');
      expect(findTechForFile('mkdocs.yaml')?.key).toBe('mkdocs');
      expect(findTechForPackage('mkdocs')?.key).toBe('mkdocs');
      expect(findTechForPackage('mkdocs-material')?.key).toBe('mkdocs');

      // Docsify
      expect(findTechForFile('.docsify')?.key).toBe('docsify');
      expect(findTechForPackage('docsify')?.key).toBe('docsify');
      expect(findTechForPackage('docsify-cli')?.key).toBe('docsify');

      // Hexo
      expect(findTechForFile('_config.hexo.yml')?.key).toBe('hexo');
      expect(findTechForFile('_config.yml')?.key).toBe('hexo');
      expect(findTechForPackage('hexo')?.key).toBe('hexo');
    });

    it('detects Tier 48: Infrastructure as Code, Cloud Provisioning & Kubernetes Packaging', () => {
      // Ansible
      expect(findTechForFile('ansible.cfg')?.key).toBe('ansible');
      expect(findTechForFile('playbook.yml')?.key).toBe('ansible');
      expect(findTechForPackage('ansible')?.key).toBe('ansible');

      // Pulumi
      expect(findTechForFile('Pulumi.yaml')?.key).toBe('pulumi');
      expect(findTechForFile('Pulumi.dev.yaml')?.key).toBe('pulumi');
      expect(findTechForPackage('@pulumi/pulumi')?.key).toBe('pulumi');

      // OpenTofu
      expect(findTechForFile('.opentofu.lock.hcl')?.key).toBe('opentofu');
      expect(findTechForFile('main.tofu')?.key).toBe('opentofu');
      expect(findTechForPackage('tofu')?.key).toBe('opentofu');

      // Packer
      expect(findTechForFile('packer.json')?.key).toBe('packer');
      expect(findTechForFile('template.pkr.hcl')?.key).toBe('packer');
      expect(findTechForPackage('packer')?.key).toBe('packer');

      // Vagrant
      expect(findTechForFile('Vagrantfile')?.key).toBe('vagrant');
      expect(findTechForPackage('vagrant')?.key).toBe('vagrant');

      // Helm
      expect(findTechForFile('Chart.yaml')?.key).toBe('helm');
      expect(findTechForFile('values.yaml')?.key).toBe('helm');
      expect(findTechForPackage('helm')?.key).toBe('helm');
    });

    it('detects Tier 49: Embedded Systems, IoT, Microcontroller Platforms & Hardware SDKs', () => {
      // Arduino
      expect(findTechForFile('blink.ino')?.key).toBe('arduino');
      expect(findTechForFile('sketch.yaml')?.key).toBe('arduino');
      expect(findTechForFile('arduino.json')?.key).toBe('arduino');
      expect(findTechForPackage('arduino')?.key).toBe('arduino');

      // PlatformIO
      expect(findTechForFile('platformio.ini')?.key).toBe('platformio');
      expect(findTechForPackage('platformio')?.key).toBe('platformio');

      // Espressif ESP-IDF
      expect(findTechForFile('sdkconfig')?.key).toBe('espressif');
      expect(findTechForFile('sdkconfig.defaults')?.key).toBe('espressif');
      expect(findTechForPackage('esp-idf')?.key).toBe('espressif');

      // Raspberry Pi
      expect(findTechForFile('config.txt')?.key).toBe('raspberrypi');
      expect(findTechForFile('cmdline.txt')?.key).toBe('raspberrypi');
      expect(findTechForPackage('rpi-gpio')?.key).toBe('raspberrypi');

      // Adafruit
      expect(findTechForFile('boot.py')?.key).toBe('adafruit');
      expect(findTechForFile('code.py')?.key).toBe('adafruit');
      expect(findTechForPackage('adafruit-circuitpython')?.key).toBe('adafruit');

      // BBC micro:bit
      expect(findTechForFile('microbit.hex')?.key).toBe('microbit');
      expect(findTechForPackage('@microbit/microbit-fs')?.key).toBe('microbit');
    });

    it('detects Tier 50: Big Data Distributed Processing, Data Pipelines & Distributed Task Queues', () => {
      // Apache Spark
      expect(findTechForFile('spark-defaults.conf')?.key).toBe('spark');
      expect(findTechForFile('spark-env.sh')?.key).toBe('spark');
      expect(findTechForPackage('spark')?.key).toBe('spark');

      // Apache Flink
      expect(findTechForFile('flink-conf.yaml')?.key).toBe('flink');
      expect(findTechForPackage('flink')?.key).toBe('flink');

      // Apache Airflow
      expect(findTechForFile('airflow.cfg')?.key).toBe('airflow');
      expect(findTechForPackage('apache-airflow')?.key).toBe('airflow');

      // Apache Hadoop
      expect(findTechForFile('core-site.xml')?.key).toBe('hadoop');
      expect(findTechForFile('hdfs-site.xml')?.key).toBe('hadoop');
      expect(findTechForPackage('hadoop')?.key).toBe('hadoop');

      // Apache Pulsar
      expect(findTechForFile('pulsar.conf')?.key).toBe('pulsar');
      expect(findTechForPackage('pulsar-client')?.key).toBe('pulsar');

      // Celery
      expect(findTechForFile('celery.py')?.key).toBe('celery');
      expect(findTechForFile('celeryconfig.py')?.key).toBe('celery');
      expect(findTechForPackage('celery')?.key).toBe('celery');
    });

    it('detects Tier 51: Identity, Access Management (IAM), Secrets & Auth Infrastructure', () => {
      // HashiCorp Vault
      expect(findTechForFile('vault.hcl')?.key).toBe('vault');
      expect(findTechForFile('vault.json')?.key).toBe('vault');
      expect(findTechForPackage('@hashicorp/vault-client')?.key).toBe('vault');

      // Keycloak
      expect(findTechForFile('keycloak.json')?.key).toBe('keycloak');
      expect(findTechForPackage('keycloak-connect')?.key).toBe('keycloak');

      // Ory
      expect(findTechForFile('ory.json')?.key).toBe('ory');
      expect(findTechForFile('kratos.yml')?.key).toBe('ory');
      expect(findTechForPackage('@ory/client')?.key).toBe('ory');

      // Auth0
      expect(findTechForFile('auth0.json')?.key).toBe('auth0');
      expect(findTechForPackage('auth0')?.key).toBe('auth0');
      expect(findTechForPackage('@auth0/nextjs-auth0')?.key).toBe('auth0');

      // Okta
      expect(findTechForFile('okta.json')?.key).toBe('okta');
      expect(findTechForFile('okta.yaml')?.key).toBe('okta');
      expect(findTechForPackage('@okta/okta-auth-js')?.key).toBe('okta');

      // Passbolt
      expect(findTechForFile('passbolt.php')?.key).toBe('passbolt');
      expect(findTechForPackage('passbolt-cli')?.key).toBe('passbolt');

      // CircleCI
      expect(findTechForFile('circle.yml')?.key).toBe('circleci');
      expect(findTechForFolder('.circleci')?.key).toBe('circleci');
      expect(findTechForFile('config.yml', { filePath: '/project/.circleci/config.yml' })?.key).toBe('circleci');
      expect(findTechForPackage('@circleci/circleci-config-sdk')?.key).toBe('circleci');

      // Travis CI
      expect(findTechForFile('.travis.yml')?.key).toBe('travis');
      expect(findTechForFile('travis.yml')?.key).toBe('travis');
      expect(findTechForPackage('travis-ci')?.key).toBe('travis');

      // TeamCity
      expect(findTechForFolder('.teamcity')?.key).toBe('teamcity');
      expect(findTechForFile('settings.kts', { filePath: '/project/.teamcity/settings.kts' })?.key).toBe('teamcity');
      expect(findTechForPackage('teamcity-rest-client')?.key).toBe('teamcity');

      // Buildkite
      expect(findTechForFile('buildkite.json')?.key).toBe('buildkite');
      expect(findTechForFolder('.buildkite')?.key).toBe('buildkite');
      expect(findTechForFile('pipeline.yml', { filePath: '/project/.buildkite/pipeline.yml' })?.key).toBe('buildkite');
      expect(findTechForPackage('@buildkite/agent-node')?.key).toBe('buildkite');

      // Drone CI
      expect(findTechForFile('.drone.yml')?.key).toBe('drone');
      expect(findTechForFile('.drone.jsonnet')?.key).toBe('drone');
      expect(findTechForPackage('drone-node')?.key).toBe('drone');

      // Argo
      expect(findTechForFile('argo.yaml')?.key).toBe('argo');
      expect(findTechForFile('argocd.yaml')?.key).toBe('argo');
      expect(findTechForPackage('@argoproj/argo-workflows')?.key).toBe('argo');
      expect(findTechForPackage('@argoproj/argo-cd')?.key).toBe('argo');

      // Neo4j
      expect(findTechForFile('neo4j.conf')?.key).toBe('neo4j');
      expect(findTechForPackage('neo4j-driver')?.key).toBe('neo4j');
      expect(findTechForPackage('@neo4j/graphql')?.key).toBe('neo4j');

      // ArangoDB
      expect(findTechForFile('arangod.conf')?.key).toBe('arangodb');
      expect(findTechForFile('arangosh.conf')?.key).toBe('arangodb');
      expect(findTechForPackage('arangojs')?.key).toBe('arangodb');

      // Dgraph
      expect(findTechForFile('dgraph.yml')?.key).toBe('dgraph');
      expect(findTechForPackage('dgraph-js')?.key).toBe('dgraph');

      // JanusGraph
      expect(findTechForFile('janusgraph.properties')?.key).toBe('janusgraph');
      expect(findTechForPackage('janusgraph')?.key).toBe('janusgraph');

      // SurrealDB
      expect(findTechForFile('surreal.db')?.key).toBe('surrealdb');
      expect(findTechForFile('schema.surql')?.key).toBe('surrealdb');
      expect(findTechForPackage('surrealdb')?.key).toBe('surrealdb');

      // Fauna
      expect(findTechForFile('.faurc')?.key).toBe('fauna');
      expect(findTechForFile('fauna.json')?.key).toBe('fauna');
      expect(findTechForPackage('fauna')?.key).toBe('fauna');
      expect(findTechForPackage('faunadb')?.key).toBe('fauna');

      // ClickHouse
      expect(findTechForFile('clickhouse-config.xml')?.key).toBe('clickhouse');
      expect(findTechForPackage('@clickhouse/client')?.key).toBe('clickhouse');

      // TimescaleDB
      expect(findTechForFile('timescaledb.conf')?.key).toBe('timescale');
      expect(findTechForPackage('@timescale/timescaledb')?.key).toBe('timescale');

      // InfluxDB
      expect(findTechForFile('influxdb.conf')?.key).toBe('influxdb');
      expect(findTechForFile('influxdb.toml')?.key).toBe('influxdb');
      expect(findTechForPackage('@influxdata/influxdb-client')?.key).toBe('influxdb');

      // DuckDB
      expect(findTechForFile('.duckdbrc')?.key).toBe('duckdb');
      expect(findTechForFile('analytics.duckdb')?.key).toBe('duckdb');
      expect(findTechForPackage('duckdb')?.key).toBe('duckdb');

      // VictoriaMetrics
      expect(findTechForFile('victoria-metrics.yml')?.key).toBe('victoriametrics');
      expect(findTechForFile('victoriametrics.yml')?.key).toBe('victoriametrics');
      expect(findTechForPackage('victoriametrics')?.key).toBe('victoriametrics');

      // ScyllaDB
      expect(findTechForFile('scylla.yaml')?.key).toBe('scylladb');
      expect(findTechForFile('scylla.yml')?.key).toBe('scylladb');
      expect(findTechForPackage('scylladb')?.key).toBe('scylladb');

      // Puppeteer
      expect(findTechForFile('puppeteer.config.cjs')?.key).toBe('puppeteer');
      expect(findTechForFile('.puppeteerrc.json')?.key).toBe('puppeteer');
      expect(findTechForPackage('puppeteer')?.key).toBe('puppeteer');

      // Selenium
      expect(findTechForFile('selenium.json')?.key).toBe('selenium');
      expect(findTechForFile('selenium-grid.yml')?.key).toBe('selenium');
      expect(findTechForPackage('selenium-webdriver')?.key).toBe('selenium');

      // WebDriverIO
      expect(findTechForFile('wdio.conf.js')?.key).toBe('webdriverio');
      expect(findTechForFile('wdio.conf.ts')?.key).toBe('webdriverio');
      expect(findTechForPackage('@wdio/cli')?.key).toBe('webdriverio');

      // TestCafe
      expect(findTechForFile('.testcaferc.json')?.key).toBe('testcafe');
      expect(findTechForFile('.testcaferc.js')?.key).toBe('testcafe');
      expect(findTechForPackage('testcafe')?.key).toBe('testcafe');

      // Appium
      expect(findTechForFile('appium.txt')?.key).toBe('appium');
      expect(findTechForFile('.appiumrc.json')?.key).toBe('appium');
      expect(findTechForPackage('appium')?.key).toBe('appium');

      // Cucumber
      expect(findTechForFile('cucumber.js')?.key).toBe('cucumber');
      expect(findTechForFile('login.feature')?.key).toBe('cucumber');
      expect(findTechForPackage('@cucumber/cucumber')?.key).toBe('cucumber');

      // CockroachDB
      expect(findTechForFile('cockroach.yml')?.key).toBe('cockroachdb');
      expect(findTechForFile('cockroach.yaml')?.key).toBe('cockroachdb');
      expect(findTechForPackage('cockroachdb')?.key).toBe('cockroachdb');

      // TiDB
      expect(findTechForFile('tidb.toml')?.key).toBe('tidb');
      expect(findTechForPackage('tidb')?.key).toBe('tidb');

      // PlanetScale
      expect(findTechForFile('.pscale.json')?.key).toBe('planetscale');
      expect(findTechForFile('pscale.json')?.key).toBe('planetscale');
      expect(findTechForPackage('@planetscale/database')?.key).toBe('planetscale');

      // SingleStore
      expect(findTechForFile('singlestore.cnf')?.key).toBe('singlestore');
      expect(findTechForFile('memsql.cnf')?.key).toBe('singlestore');
      expect(findTechForPackage('@singlestore/client')?.key).toBe('singlestore');

      // etcd
      expect(findTechForFile('etcd.yml')?.key).toBe('etcd');
      expect(findTechForFile('etcd.conf')?.key).toBe('etcd');
      expect(findTechForPackage('etcd3')?.key).toBe('etcd');

      // Consul
      expect(findTechForFile('consul.hcl')?.key).toBe('consul');
      expect(findTechForFile('consul.json')?.key).toBe('consul');
      expect(findTechForPackage('consul')?.key).toBe('consul');

      // Milvus
      expect(findTechForFile('milvus.yaml')?.key).toBe('milvus');
      expect(findTechForPackage('@zilliz/milvus2-sdk-node')?.key).toBe('milvus');

      // Qdrant
      expect(findTechForFile('qdrant.yaml')?.key).toBe('qdrant');
      expect(findTechForPackage('@qdrant/js-client-rest')?.key).toBe('qdrant');

      // OpenSearch
      expect(findTechForFile('opensearch.yml')?.key).toBe('opensearch');
      expect(findTechForPackage('@opensearch-project/opensearch')?.key).toBe('opensearch');

      // Algolia
      expect(findTechForFile('algolia.json')?.key).toBe('algolia');
      expect(findTechForPackage('algoliasearch')?.key).toBe('algolia');

      // Apache Solr
      expect(findTechForFile('solr.xml')?.key).toBe('solr');
      expect(findTechForFile('solrconfig.xml')?.key).toBe('solr');
      expect(findTechForPackage('solr-client')?.key).toBe('solr');

      // NATS
      expect(findTechForFile('nats-server.conf')?.key).toBe('nats');
      expect(findTechForFile('nats.conf')?.key).toBe('nats');
      expect(findTechForPackage('nats')?.key).toBe('nats');

      // Traefik
      expect(findTechForFile('traefik.yml')?.key).toBe('traefik');
      expect(findTechForFile('traefik.toml')?.key).toBe('traefik');

      // Kong
      expect(findTechForFile('kong.yml')?.key).toBe('kong');
      expect(findTechForFile('kong.yaml')?.key).toBe('kong');
      expect(findTechForPackage('kong-pdk')?.key).toBe('kong');

      // Caddy
      expect(findTechForFile('Caddyfile')?.key).toBe('caddy');
      expect(findTechForFile('caddy.json')?.key).toBe('caddy');

      // Envoy
      expect(findTechForFile('envoy.yaml')?.key).toBe('envoy');
      expect(findTechForFile('envoy.yml')?.key).toBe('envoy');

      // Istio
      expect(findTechForFile('istio-operator.yaml')?.key).toBe('istio');
      expect(findTechForFile('istio-operator.yml')?.key).toBe('istio');

      // HAProxy
      expect(findTechForFile('haproxy.cfg')?.key).toBe('haproxy');

      // Home Assistant
      expect(findTechForFile('automations.yaml')?.key).toBe('homeassistant');
      expect(findTechForFile('scenes.yaml')?.key).toBe('homeassistant');
      expect(findTechForFolder('homeassistant')?.key).toBe('homeassistant');
      expect(
        findTechForFile('configuration.yaml', { filePath: '/home/user/.homeassistant/configuration.yaml' })?.key,
      ).toBe('homeassistant');
      expect(findTechForPackage('home-assistant-js-websocket')?.key).toBe('homeassistant');

      // Node-RED
      expect(findTechForFile('flows.json')?.key).toBe('nodered');
      expect(findTechForFolder('.node-red')?.key).toBe('nodered');
      expect(findTechForPackage('node-red')?.key).toBe('nodered');

      // Mosquitto
      expect(findTechForFile('mosquitto.conf')?.key).toBe('mosquitto');
      expect(findTechForPackage('mqtt')?.key).toBe('mosquitto');

      // Zigbee
      expect(findTechForFile('zigbee2mqtt.yaml')?.key).toBe('zigbee');
      expect(findTechForFile('zigbee2mqtt.yml')?.key).toBe('zigbee');
      expect(findTechForPackage('zigbee-herdsman')?.key).toBe('zigbee');

      // ESPHome
      expect(findTechForFile('esphome.yaml')?.key).toBe('esphome');
      expect(findTechForFolder('esphome')?.key).toBe('esphome');
      expect(findTechForPackage('@esphome/native-api')?.key).toBe('esphome');

      // openHAB
      expect(findTechForFile('openhab.cfg')?.key).toBe('openhab');
      expect(findTechForFile('runtime.cfg')?.key).toBe('openhab');
      expect(findTechForFolder('openhab')?.key).toBe('openhab');
      expect(findTechForPackage('openhab-node-red')?.key).toBe('openhab');

      // WireGuard
      expect(findTechForFile('wg0.conf')?.key).toBe('wireguard');
      expect(findTechForFile('wireguard.conf')?.key).toBe('wireguard');
      expect(findTechForPackage('wireguard')?.key).toBe('wireguard');

      // Tailscale
      expect(findTechForFile('tailscale.json')?.key).toBe('tailscale');
      expect(findTechForFile('.tailscale')?.key).toBe('tailscale');
      expect(findTechForPackage('@tailscale/connect')?.key).toBe('tailscale');

      // OpenVPN
      expect(findTechForFile('client.ovpn')?.key).toBe('openvpn');
      expect(findTechForFile('openvpn.conf')?.key).toBe('openvpn');
      expect(findTechForPackage('openvpn')?.key).toBe('openvpn');

      // Cilium
      expect(findTechForFile('cilium.yaml')?.key).toBe('cilium');
      expect(findTechForFile('cilium.yml')?.key).toBe('cilium');

      // Linkerd
      expect(findTechForFile('linkerd.yaml')?.key).toBe('linkerd');
      expect(findTechForFile('linkerd.yml')?.key).toBe('linkerd');

      // ZeroTier
      expect(findTechForFile('zerotier-one.conf')?.key).toBe('zerotier');
      expect(findTechForFile('zerotier.json')?.key).toBe('zerotier');
      expect(findTechForPackage('zerotier')?.key).toBe('zerotier');

      // Unreal Engine
      expect(findTechForFile('MyGame.uproject')?.key).toBe('unreal');
      expect(findTechForFile('DefaultEngine.ini')?.key).toBe('unreal');

      // Unity
      expect(findTechForFile('MainScene.unity')?.key).toBe('unity');
      expect(findTechForFile('ProjectSettings.asset')?.key).toBe('unity');
      expect(findTechForPackage('unity')?.key).toBe('unity');

      // Godot
      expect(findTechForFile('project.godot')?.key).toBe('godot');
      expect(findTechForFile('main.tscn')?.key).toBe('godot');
      expect(findTechForPackage('godot')?.key).toBe('godot');

      // GameMaker
      expect(findTechForFile('project.yyp')?.key).toBe('gamemaker');
      expect(findTechForFile('player.gml')?.key).toBe('gamemaker');

      // Blender
      expect(findTechForFile('character.blend')?.key).toBe('blender');
      expect(findTechForPackage('bpy')?.key).toBe('blender');

      // MonoGame
      expect(findTechForFile('Content.mgcb')?.key).toBe('monogame');
      expect(findTechForPackage('monogame.framework')?.key).toBe('monogame');

      // IPFS
      expect(findTechForFile('ipfs.json')?.key).toBe('ipfs');
      expect(findTechForFolder('.ipfs')?.key).toBe('ipfs');
      expect(findTechForPackage('ipfs')?.key).toBe('ipfs');

      // Tor
      expect(findTechForFile('torrc')?.key).toBe('tor');
      expect(findTechForPackage('tor-request')?.key).toBe('tor');

      // BitTorrent
      expect(findTechForFile('ubuntu.torrent')?.key).toBe('bittorrent');
      expect(findTechForPackage('webtorrent')?.key).toBe('bittorrent');

      // Matrix
      expect(findTechForFile('matrix.json')?.key).toBe('matrix');
      expect(findTechForPackage('matrix-js-sdk')?.key).toBe('matrix');

      // XMPP
      expect(findTechForFile('prosody.cfg.lua')?.key).toBe('xmpp');
      expect(findTechForPackage('@xmpp/client')?.key).toBe('xmpp');

      // Mastodon
      expect(findTechForFile('mastodon.yml')?.key).toBe('mastodon');
      expect(findTechForPackage('mastodon-api')?.key).toBe('mastodon');

      // Grafana
      expect(findTechForFile('grafana.ini')?.key).toBe('grafana');
      expect(findTechForPackage('@grafana/data')?.key).toBe('grafana');

      // Kibana
      expect(findTechForFile('kibana.yml')?.key).toBe('kibana');
      expect(findTechForPackage('@kbn/ui-shared-deps')?.key).toBe('kibana');

      // Jaeger
      expect(findTechForFile('jaeger.yaml')?.key).toBe('jaeger');
      expect(findTechForFile('jaeger.yml')?.key).toBe('jaeger');
      expect(findTechForPackage('jaeger-client')?.key).toBe('jaeger');

      // Fluentd
      expect(findTechForFile('fluent.conf')?.key).toBe('fluentd');
      expect(findTechForFile('fluentd.conf')?.key).toBe('fluentd');
      expect(findTechForPackage('fluent-logger')?.key).toBe('fluentd');

      // Metabase
      expect(findTechForFile('metabase.json')?.key).toBe('metabase');
      expect(findTechForPackage('metabase-api')?.key).toBe('metabase');

      // Apache ECharts
      expect(findTechForPackage('echarts')?.key).toBe('echarts');
      expect(findTechForPackage('echarts-for-react')?.key).toBe('echarts');

      // Fly.io
      expect(findTechForFile('fly.toml')?.key).toBe('flyio');
      expect(findTechForPackage('flyctl')?.key).toBe('flyio');

      // Railway
      expect(findTechForFile('railway.json')?.key).toBe('railway');
      expect(findTechForFile('railway.toml')?.key).toBe('railway');
      expect(findTechForPackage('@railway/cli')?.key).toBe('railway');

      // Render
      expect(findTechForFile('render.yaml')?.key).toBe('render');
      expect(findTechForFile('render.yml')?.key).toBe('render');

      // DigitalOcean
      expect(findTechForFile('do-app.yaml')?.key).toBe('digitalocean');
      expect(findTechForFile('digitalocean.yaml')?.key).toBe('digitalocean');
      expect(findTechForPackage('digitalocean-node')?.key).toBe('digitalocean');

      // Fastly
      expect(findTechForFile('fastly.toml')?.key).toBe('fastly');
      expect(findTechForPackage('@fastly/js-compute')?.key).toBe('fastly');

      // Hetzner
      expect(findTechForFile('hcloud.yaml')?.key).toBe('hetzner');
      expect(findTechForPackage('hcloud')?.key).toBe('hetzner');

      // Podman
      expect(findTechForFile('containers.conf')?.key).toBe('podman');
      expect(findTechForFile('podman-compose.yml')?.key).toBe('podman');
      expect(findTechForPackage('podman')?.key).toBe('podman');

      // containerd
      expect(findTechForFile('containerd.toml')?.key).toBe('containerd');

      // K3s
      expect(findTechForFile('k3s.yaml')?.key).toBe('k3s');
      expect(findTechForFile('k3s.yml')?.key).toBe('k3s');

      // QEMU
      expect(findTechForFile('qemu.conf')?.key).toBe('qemu');
      expect(findTechForFile('qemu-system.conf')?.key).toBe('qemu');

      // VirtualBox
      expect(findTechForFile('my-vm.vbox')?.key).toBe('virtualbox');
      expect(findTechForFile('virtualbox.xml')?.key).toBe('virtualbox');

      // Wasmer
      expect(findTechForFile('wasmer.toml')?.key).toBe('wasmer');
      expect(findTechForPackage('@wasmer/wasi')?.key).toBe('wasmer');

      // gRPC
      expect(findTechForPackage('@grpc/grpc-js')?.key).toBe('grpc');
      expect(findTechForFolder('src/grpc')?.key).toBe('grpc');

      // Apache Thrift
      expect(findTechForFile('service.thrift')?.key).toBe('thrift');
      expect(findTechForPackage('thrift')?.key).toBe('thrift');

      // Apache Avro
      expect(findTechForFile('schema.avsc')?.key).toBe('avro');
      expect(findTechForPackage('avsc')?.key).toBe('avro');

      // FlatBuffers
      expect(findTechForFile('monster.fbs')?.key).toBe('flatbuffers');
      expect(findTechForPackage('flatbuffers')?.key).toBe('flatbuffers');

      // Cap'n Proto
      expect(findTechForFile('point.capnp')?.key).toBe('capnp');
      expect(findTechForPackage('capnp-ts')?.key).toBe('capnp');

      // MessagePack
      expect(findTechForFile('payload.msgpack')?.key).toBe('msgpack');
      expect(findTechForPackage('@msgpack/msgpack')?.key).toBe('msgpack');

      // dbt
      expect(findTechForFile('dbt_project.yml')?.key).toBe('dbt');
      expect(findTechForPackage('dbt-core')?.key).toBe('dbt');
      expect(findTechForFolder('analytics/dbt')?.key).toBe('dbt');

      // Dagster
      expect(findTechForFile('dagster.yaml')?.key).toBe('dagster');
      expect(findTechForPackage('@dagster-io/dagster')?.key).toBe('dagster');
      expect(findTechForFolder('.dagster')?.key).toBe('dagster');

      // Prefect
      expect(findTechForFile('prefect.yaml')?.key).toBe('prefect');
      expect(findTechForPackage('prefect')?.key).toBe('prefect');
      expect(findTechForFolder('.prefect')?.key).toBe('prefect');

      // Trino
      expect(findTechForFile('trino.properties')?.key).toBe('trino');
      expect(findTechForPackage('trino-client')?.key).toBe('trino');

      // Airbyte
      expect(findTechForFile('airbyte.yml')?.key).toBe('airbyte');
      expect(findTechForPackage('airbyte-api')?.key).toBe('airbyte');
      expect(findTechForFolder('.airbyte')?.key).toBe('airbyte');

      // Apache Beam
      expect(findTechForFile('beam.yaml')?.key).toBe('beam');
      expect(findTechForPackage('apache-beam')?.key).toBe('beam');
      expect(findTechForFolder('src/beam')?.key).toBe('beam');

      // FluxCD
      expect(findTechForFile('gotk-sync.yaml')?.key).toBe('flux');
      expect(findTechForPackage('@fluxcd/flux2')?.key).toBe('flux');
      expect(findTechForFolder('clusters/flux-system')?.key).toBe('flux');

      // Crossplane
      expect(findTechForFile('crossplane.yaml')?.key).toBe('crossplane');
      expect(findTechForPackage('@crossplane/crossplane')?.key).toBe('crossplane');
      expect(findTechForFolder('apis/crossplane')?.key).toBe('crossplane');

      // Spinnaker
      expect(findTechForFile('spinnaker.yml')?.key).toBe('spinnaker');
      expect(findTechForPackage('@spinnaker/core')?.key).toBe('spinnaker');
      expect(findTechForFolder('.hal')?.key).toBe('spinnaker');

      // Harbor
      expect(findTechForFile('harbor.yml')?.key).toBe('harbor');
      expect(findTechForPackage('@goharbor/harbor')?.key).toBe('harbor');
      expect(findTechForFolder('harbor')?.key).toBe('harbor');

      // Tekton
      expect(findTechForFile('tekton.yaml')?.key).toBe('tekton');
      expect(findTechForPackage('@tektoncd/cli')?.key).toBe('tekton');
      expect(findTechForFolder('.tekton')?.key).toBe('tekton');

      // KEDA
      expect(findTechForFile('scaledobject.yaml')?.key).toBe('keda');
      expect(findTechForPackage('@kedacore/keda')?.key).toBe('keda');
      expect(findTechForFolder('keda')?.key).toBe('keda');

      // Postman
      expect(findTechForFile('postman_collection.json')?.key).toBe('postman');
      expect(findTechForPackage('newman')?.key).toBe('postman');
      expect(findTechForFolder('tests/postman')?.key).toBe('postman');

      // Insomnia
      expect(findTechForFile('insomnia.yaml')?.key).toBe('insomnia');
      expect(findTechForPackage('insomnia-inso')?.key).toBe('insomnia');
      expect(findTechForFolder('.insomnia')?.key).toBe('insomnia');

      // Hoppscotch
      expect(findTechForFile('hoppscotch.json')?.key).toBe('hoppscotch');
      expect(findTechForPackage('@hoppscotch/cli')?.key).toBe('hoppscotch');
      expect(findTechForFolder('.hoppscotch')?.key).toBe('hoppscotch');

      // Mock Service Worker
      expect(findTechForFile('mockServiceWorker.js')?.key).toBe('msw');
      expect(findTechForPackage('msw')?.key).toBe('msw');
      expect(findTechForFolder('src/mocks')?.key).toBe('msw');

      // WireMock
      expect(findTechForFile('wiremock.json')?.key).toBe('wiremock');
      expect(findTechForPackage('wiremock')?.key).toBe('wiremock');
      expect(findTechForFolder('wiremock/mappings')?.key).toBe('wiremock');

      // Spectral
      expect(findTechForFile('.spectral.yaml')?.key).toBe('spectral');
      expect(findTechForPackage('@stoplight/spectral-cli')?.key).toBe('spectral');
      expect(findTechForFolder('rules/spectral')?.key).toBe('spectral');

      // LaunchDarkly
      expect(findTechForFile('launchdarkly.json')?.key).toBe('launchdarkly');
      expect(findTechForPackage('launchdarkly-node-server-sdk')?.key).toBe('launchdarkly');
      expect(findTechForFolder('.launchdarkly')?.key).toBe('launchdarkly');

      // Flagsmith
      expect(findTechForFile('flagsmith.json')?.key).toBe('flagsmith');
      expect(findTechForPackage('flagsmith')?.key).toBe('flagsmith');
      expect(findTechForFolder('flagsmith')?.key).toBe('flagsmith');

      // Unleash
      expect(findTechForFile('unleash.yaml')?.key).toBe('unleash');
      expect(findTechForPackage('unleash-client')?.key).toBe('unleash');
      expect(findTechForFolder('unleash')?.key).toBe('unleash');

      // GrowthBook
      expect(findTechForFile('growthbook.json')?.key).toBe('growthbook');
      expect(findTechForPackage('@growthbook/growthbook')?.key).toBe('growthbook');
      expect(findTechForFolder('growthbook')?.key).toBe('growthbook');

      // OpenFeature
      expect(findTechForFile('openfeature.json')?.key).toBe('openfeature');
      expect(findTechForPackage('@openfeature/server-sdk')?.key).toBe('openfeature');
      expect(findTechForFolder('openfeature')?.key).toBe('openfeature');

      // Flipt
      expect(findTechForFile('flipt.yaml')?.key).toBe('flipt');
      expect(findTechForPackage('@flipt-io/flipt')?.key).toBe('flipt');
      expect(findTechForFolder('.flipt')?.key).toBe('flipt');

      // Liquibase
      expect(findTechForFile('liquibase.properties')?.key).toBe('liquibase');
      expect(findTechForPackage('liquibase')?.key).toBe('liquibase');
      expect(findTechForFolder('db/changelog')?.key).toBe('liquibase');

      // Flyway
      expect(findTechForFile('flyway.conf')?.key).toBe('flyway');
      expect(findTechForPackage('node-flywaydb')?.key).toBe('flyway');
      expect(findTechForFolder('flyway')?.key).toBe('flyway');

      // Atlas
      expect(findTechForFile('atlas.hcl')?.key).toBe('atlas');
      expect(findTechForPackage('@ariga/atlas-sdk')?.key).toBe('atlas');
      expect(findTechForFolder('schema/atlas')?.key).toBe('atlas');

      // Bytebase
      expect(findTechForFile('bytebase.yaml')?.key).toBe('bytebase');
      expect(findTechForPackage('@bytebase/sdk')?.key).toBe('bytebase');
      expect(findTechForFolder('.bytebase')?.key).toBe('bytebase');

      // Sqitch
      expect(findTechForFile('sqitch.plan')?.key).toBe('sqitch');
      expect(findTechForPackage('sqitch')?.key).toBe('sqitch');
      expect(findTechForFolder('sqitch')?.key).toBe('sqitch');

      // Alembic
      expect(findTechForFile('alembic.ini')?.key).toBe('alembic');
      expect(findTechForPackage('alembic')?.key).toBe('alembic');
      expect(findTechForFolder('alembic')?.key).toBe('alembic');

      // Ghost
      expect(findTechForFile('ghost.json')?.key).toBe('ghost');
      expect(findTechForPackage('ghost')?.key).toBe('ghost');
      expect(findTechForFolder('content/ghost')?.key).toBe('ghost');

      // Directus
      expect(findTechForFile('directus.config.js')?.key).toBe('directus');
      expect(findTechForPackage('directus')?.key).toBe('directus');
      expect(findTechForFolder('directus')?.key).toBe('directus');

      // Decap CMS
      expect(findTechForFile('decap.json')?.key).toBe('decap');
      expect(findTechForPackage('decap-cms-app')?.key).toBe('decap');
      expect(findTechForFolder('decap')?.key).toBe('decap');

      // TinaCMS
      expect(findTechForFile('tina-lock.json')?.key).toBe('tinacms');
      expect(findTechForPackage('tinacms')?.key).toBe('tinacms');
      expect(findTechForFolder('.tina')?.key).toBe('tinacms');

      // KeystoneJS
      expect(findTechForFile('keystone.ts')?.key).toBe('keystone');
      expect(findTechForPackage('@keystone-6/core')?.key).toBe('keystone');
      expect(findTechForFolder('keystone')?.key).toBe('keystone');

      // Prismic
      expect(findTechForFile('sm.json')?.key).toBe('prismic');
      expect(findTechForPackage('@prismicio/client')?.key).toBe('prismic');
      expect(findTechForFolder('.slicemachine')?.key).toBe('prismic');

      // Hardhat
      expect(findTechForFile('hardhat.config.js')?.key).toBe('hardhat');
      expect(findTechForPackage('@nomicfoundation/hardhat-toolbox')?.key).toBe('hardhat');
      expect(findTechForFolder('hardhat')?.key).toBe('hardhat');

      // Ethers.js
      expect(findTechForPackage('ethers')?.key).toBe('ethers');
      expect(findTechForPackage('@ethersproject/contracts')?.key).toBe('ethers');
      expect(findTechForFolder('ethers')?.key).toBe('ethers');

      // Viem
      expect(findTechForPackage('viem')?.key).toBe('viem');
      expect(findTechForFolder('viem')?.key).toBe('viem');

      // Wagmi
      expect(findTechForFile('wagmi.config.ts')?.key).toBe('wagmi');
      expect(findTechForPackage('wagmi')?.key).toBe('wagmi');
      expect(findTechForFolder('wagmi')?.key).toBe('wagmi');

      // Web3.js
      expect(findTechForPackage('web3')?.key).toBe('web3js');
      expect(findTechForPackage('web3-eth')?.key).toBe('web3js');
      expect(findTechForFolder('web3')?.key).toBe('web3js');

      // Truffle
      expect(findTechForFile('truffle-config.js')?.key).toBe('truffle');
      expect(findTechForPackage('truffle')?.key).toBe('truffle');
      expect(findTechForFolder('truffle')?.key).toBe('truffle');

      // Ethereum
      expect(findTechForFile('ethereum.json')?.key).toBe('ethereum');
      expect(findTechForPackage('@ethereumjs/vm')?.key).toBe('ethereum');
      expect(findTechForFolder('ethereum')?.key).toBe('ethereum');

      // Solana
      expect(findTechForFile('solana.json')?.key).toBe('solana');
      expect(findTechForPackage('@solana/web3.js')?.key).toBe('solana');
      expect(findTechForFolder('solana')?.key).toBe('solana');

      // Bitcoin
      expect(findTechForFile('bitcoin.conf')?.key).toBe('bitcoin');
      expect(findTechForPackage('bitcoinjs-lib')?.key).toBe('bitcoin');
      expect(findTechForFolder('bitcoin')?.key).toBe('bitcoin');

      // Polygon
      expect(findTechForFile('polygon.json')?.key).toBe('polygon');
      expect(findTechForPackage('@maticnetwork/maticjs')?.key).toBe('polygon');
      expect(findTechForFolder('polygon')?.key).toBe('polygon');
      expect(findTechForFolder('matic')?.key).toBe('polygon');

      // Polkadot
      expect(findTechForFile('polkadot.json')?.key).toBe('polkadot');
      expect(findTechForPackage('@polkadot/api')?.key).toBe('polkadot');
      expect(findTechForFolder('polkadot')?.key).toBe('polkadot');

      // Avalanche
      expect(findTechForFile('avalanche.json')?.key).toBe('avalanche');
      expect(findTechForPackage('avalanche')?.key).toBe('avalanche');
      expect(findTechForFolder('avalanche')?.key).toBe('avalanche');
      expect(findTechForFolder('avax')?.key).toBe('avalanche');

      // Phaser.js
      expect(findTechForFile('phaser.config.ts')?.key).toBe('phaser');
      expect(findTechForPackage('phaser')?.key).toBe('phaser');
      expect(findTechForPackage('phaser3-rex-plugins')?.key).toBe('phaser');
      expect(findTechForFolder('phaser')?.key).toBe('phaser');

      // Pixi.js
      expect(findTechForFile('pixi.json')?.key).toBe('pixi');
      expect(findTechForPackage('pixi.js')?.key).toBe('pixi');
      expect(findTechForPackage('@pixi/core')?.key).toBe('pixi');
      expect(findTechForFolder('pixi')?.key).toBe('pixi');

      // Babylon.js
      expect(findTechForFile('babylon.json')?.key).toBe('babylon');
      expect(findTechForPackage('@babylonjs/core')?.key).toBe('babylon');
      expect(findTechForFolder('babylon')?.key).toBe('babylon');

      // p5.js
      expect(findTechForFile('sketch.js')?.key).toBe('p5');
      expect(findTechForPackage('p5')?.key).toBe('p5');
      expect(findTechForFolder('p5')?.key).toBe('p5');

      // PlayCanvas
      expect(findTechForFile('playcanvas.json')?.key).toBe('playcanvas');
      expect(findTechForPackage('playcanvas')?.key).toBe('playcanvas');
      expect(findTechForFolder('playcanvas')?.key).toBe('playcanvas');

      // A-Frame
      expect(findTechForFile('aframe.json')?.key).toBe('aframe');
      expect(findTechForPackage('aframe')?.key).toBe('aframe');
      expect(findTechForFolder('aframe')?.key).toBe('aframe');

      // Qt
      expect(findTechForFile('main.qml')?.key).toBe('qt');
      expect(findTechForFile('mainwindow.ui')?.key).toBe('qt');
      expect(findTechForFile('qt.conf')?.key).toBe('qt');
      expect(findTechForPackage('@nodegui/nodegui')?.key).toBe('qt');
      expect(findTechForFolder('qt')?.key).toBe('qt');
      expect(findTechForFolder('qml')?.key).toBe('qt');

      // GTK
      expect(findTechForFile('window.glade')?.key).toBe('gtk');
      expect(findTechForPackage('node-gtk')?.key).toBe('gtk');
      expect(findTechForFolder('gtk')?.key).toBe('gtk');

      // Wails
      expect(findTechForFile('wails.json')?.key).toBe('wails');
      expect(findTechForPackage('@wailsapp/runtime')?.key).toBe('wails');
      expect(findTechForFolder('wails')?.key).toBe('wails');

      // Ionic
      expect(findTechForFile('ionic.config.json')?.key).toBe('ionic');
      expect(findTechForPackage('@ionic/core')?.key).toBe('ionic');
      expect(findTechForFolder('ionic')?.key).toBe('ionic');

      // Apache Cordova
      expect(findTechForFile('cordova.config.json')?.key).toBe('cordova');
      expect(findTechForPackage('cordova')?.key).toBe('cordova');
      expect(findTechForFolder('cordova')?.key).toBe('cordova');

      // NativeScript
      expect(findTechForFile('nativescript.config.ts')?.key).toBe('nativescript');
      expect(findTechForPackage('@nativescript/core')?.key).toBe('nativescript');
      expect(findTechForFolder('nativescript')?.key).toBe('nativescript');

      // Shopify
      expect(findTechForFile('shopify.app.toml')?.key).toBe('shopify');
      expect(findTechForPackage('@shopify/cli')?.key).toBe('shopify');
      expect(findTechForFolder('shopify')?.key).toBe('shopify');

      // Medusa
      expect(findTechForFile('medusa-config.js')?.key).toBe('medusa');
      expect(findTechForPackage('@medusajs/medusa')?.key).toBe('medusa');
      expect(findTechForFolder('medusa')?.key).toBe('medusa');

      // WooCommerce
      expect(findTechForFile('woocommerce.json')?.key).toBe('woocommerce');
      expect(findTechForPackage('@woocommerce/woocommerce-rest-api')?.key).toBe('woocommerce');
      expect(findTechForFolder('woocommerce')?.key).toBe('woocommerce');

      // BigCommerce
      expect(findTechForFile('stencil.conf.js')?.key).toBe('bigcommerce');
      expect(findTechForPackage('@bigcommerce/stencil-cli')?.key).toBe('bigcommerce');
      expect(findTechForFolder('bigcommerce')?.key).toBe('bigcommerce');

      // PrestaShop
      expect(findTechForFile('prestashop.json')?.key).toBe('prestashop');
      expect(findTechForPackage('prestashop')?.key).toBe('prestashop');
      expect(findTechForFolder('prestashop')?.key).toBe('prestashop');

      // Lemon Squeezy
      expect(findTechForFile('lemonsqueezy.json')?.key).toBe('lemonsqueezy');
      expect(findTechForPackage('@lemonsqueezy/lemonsqueezy.js')?.key).toBe('lemonsqueezy');
      expect(findTechForFolder('lemonsqueezy')?.key).toBe('lemonsqueezy');

      // PayPal
      expect(findTechForFile('paypal.json')?.key).toBe('paypal');
      expect(findTechForPackage('@paypal/checkout-server-sdk')?.key).toBe('paypal');
      expect(findTechForFolder('paypal')?.key).toBe('paypal');

      // Square
      expect(findTechForFile('square.json')?.key).toBe('square');
      expect(findTechForPackage('square')?.key).toBe('square');
      expect(findTechForFolder('square')?.key).toBe('square');

      // Paddle
      expect(findTechForFile('paddle.json')?.key).toBe('paddle');
      expect(findTechForPackage('@paddle/paddle-node-sdk')?.key).toBe('paddle');
      expect(findTechForFolder('paddle')?.key).toBe('paddle');

      // Adyen
      expect(findTechForFile('adyen.json')?.key).toBe('adyen');
      expect(findTechForPackage('@adyen/api-library')?.key).toBe('adyen');
      expect(findTechForFolder('adyen')?.key).toBe('adyen');

      // Braintree
      expect(findTechForFile('braintree.json')?.key).toBe('braintree');
      expect(findTechForPackage('braintree')?.key).toBe('braintree');
      expect(findTechForFolder('braintree')?.key).toBe('braintree');

      // Klarna
      expect(findTechForFile('klarna.json')?.key).toBe('klarna');
      expect(findTechForPackage('@klarna/sdk')?.key).toBe('klarna');
      expect(findTechForFolder('klarna')?.key).toBe('klarna');

      // MinIO
      expect(findTechForFile('minio.json')?.key).toBe('minio');
      expect(findTechForPackage('minio')?.key).toBe('minio');
      expect(findTechForFolder('minio')?.key).toBe('minio');

      // Cloudinary
      expect(findTechForFile('cloudinary.json')?.key).toBe('cloudinary');
      expect(findTechForPackage('cloudinary')?.key).toBe('cloudinary');
      expect(findTechForPackage('@cloudinary/url-gen')?.key).toBe('cloudinary');
      expect(findTechForFolder('cloudinary')?.key).toBe('cloudinary');

      // Ceph
      expect(findTechForFile('ceph.conf')?.key).toBe('ceph');
      expect(findTechForPackage('ceph')?.key).toBe('ceph');
      expect(findTechForFolder('ceph')?.key).toBe('ceph');

      // Dropbox
      expect(findTechForFile('dropbox.json')?.key).toBe('dropbox');
      expect(findTechForPackage('dropbox')?.key).toBe('dropbox');
      expect(findTechForFolder('dropbox')?.key).toBe('dropbox');

      // Backblaze B2
      expect(findTechForFile('backblaze.json')?.key).toBe('backblaze');
      expect(findTechForPackage('@backblaze/b2-sdk')?.key).toBe('backblaze');
      expect(findTechForFolder('backblaze')?.key).toBe('backblaze');

      // Wasabi
      expect(findTechForFile('wasabi.json')?.key).toBe('wasabi');
      expect(findTechForPackage('@wasabi/storage')?.key).toBe('wasabi');
      expect(findTechForFolder('wasabi')?.key).toBe('wasabi');

      // PyTorch
      expect(findTechForFile('model.pt')?.key).toBe('pytorch');
      expect(findTechForFile('weights.pth')?.key).toBe('pytorch');
      expect(findTechForPackage('torch')?.key).toBe('pytorch');
      expect(findTechForFolder('pytorch')?.key).toBe('pytorch');
      expect(findTechForFolder('torch')?.key).toBe('pytorch');

      // TensorFlow
      expect(findTechForFile('saved_model.pb')?.key).toBe('tensorflow');
      expect(findTechForPackage('@tensorflow/tfjs')?.key).toBe('tensorflow');
      expect(findTechForFolder('tensorflow')?.key).toBe('tensorflow');
      expect(findTechForFolder('tf')?.key).toBe('tensorflow');

      // Keras
      expect(findTechForFile('model.h5')?.key).toBe('keras');
      expect(findTechForPackage('keras')?.key).toBe('keras');
      expect(findTechForFolder('keras')?.key).toBe('keras');

      // ONNX
      expect(findTechForFile('model.onnx')?.key).toBe('onnx');
      expect(findTechForPackage('onnxruntime')?.key).toBe('onnx');
      expect(findTechForFolder('onnx')?.key).toBe('onnx');

      // scikit-learn
      expect(findTechForPackage('scikit-learn')?.key).toBe('scikitlearn');
      expect(findTechForPackage('sklearn')?.key).toBe('scikitlearn');
      expect(findTechForFolder('sklearn')?.key).toBe('scikitlearn');

      // Pandas
      expect(findTechForPackage('pandas')?.key).toBe('pandas');
      expect(findTechForPackage('pandas-js')?.key).toBe('pandas');
      expect(findTechForFolder('pandas')?.key).toBe('pandas');

      // Weights & Biases
      expect(findTechForFile('wandb.json')?.key).toBe('wandb');
      expect(findTechForPackage('wandb')?.key).toBe('wandb');
      expect(findTechForFolder('wandb')?.key).toBe('wandb');

      // MLflow
      expect(findTechForFile('MLproject')?.key).toBe('mlflow');
      expect(findTechForFile('mlflow.yaml')?.key).toBe('mlflow');
      expect(findTechForPackage('mlflow')?.key).toBe('mlflow');
      expect(findTechForFolder('mlflow')?.key).toBe('mlflow');

      // DVC
      expect(findTechForFile('dvc.yaml')?.key).toBe('dvc');
      expect(findTechForFile('dvc.lock')?.key).toBe('dvc');
      expect(findTechForPackage('dvc')?.key).toBe('dvc');
      expect(findTechForFolder('dvc')?.key).toBe('dvc');

      // Ray
      expect(findTechForFile('ray.yaml')?.key).toBe('ray');
      expect(findTechForPackage('ray')?.key).toBe('ray');
      expect(findTechForPackage('@ray-project/ray')?.key).toBe('ray');
      expect(findTechForFolder('ray')?.key).toBe('ray');

      // BentoML
      expect(findTechForFile('bentofile.yaml')?.key).toBe('bentoml');
      expect(findTechForPackage('bentoml')?.key).toBe('bentoml');
      expect(findTechForFolder('bentoml')?.key).toBe('bentoml');

      // NumPy
      expect(findTechForFile('data.npy')?.key).toBe('numpy');
      expect(findTechForFile('archive.npz')?.key).toBe('numpy');
      expect(findTechForPackage('numpy')?.key).toBe('numpy');
      expect(findTechForFolder('numpy')?.key).toBe('numpy');

      // MDX
      expect(findTechForFile('post.mdx')?.key).toBe('mdx');
      expect(findTechForPackage('@mdx-js/react')?.key).toBe('mdx');
      expect(findTechForFolder('mdx')?.key).toBe('mdx');

      // VitePress
      expect(findTechForPackage('vitepress')?.key).toBe('vitepress');
      expect(findTechForFolder('vitepress')?.key).toBe('vitepress');

      // Nextra
      expect(findTechForFile('theme.config.tsx')?.key).toBe('nextra');
      expect(findTechForPackage('nextra')?.key).toBe('nextra');
      expect(findTechForFolder('nextra')?.key).toBe('nextra');

      // mdBook
      expect(findTechForFile('book.toml')?.key).toBe('mdbook');
      expect(findTechForPackage('mdbook')?.key).toBe('mdbook');
      expect(findTechForFolder('mdbook')?.key).toBe('mdbook');

      // Sphinx
      expect(findTechForFile('conf.py')?.key).toBe('sphinx');
      expect(findTechForPackage('sphinx')?.key).toBe('sphinx');
      expect(findTechForFolder('sphinx')?.key).toBe('sphinx');

      // Read the Docs
      expect(findTechForFile('.readthedocs.yaml')?.key).toBe('readthedocs');
      expect(findTechForPackage('readthedocs-sphinx-ext')?.key).toBe('readthedocs');
      expect(findTechForFolder('readthedocs')?.key).toBe('readthedocs');

      // Discord
      expect(findTechForPackage('discord.js')?.key).toBe('discord');
      expect(findTechForPackage('@discordjs/rest')?.key).toBe('discord');
      expect(findTechForFolder('discord')?.key).toBe('discord');

      // Telegram
      expect(findTechForPackage('telegraf')?.key).toBe('telegram');
      expect(findTechForPackage('grammy')?.key).toBe('telegram');
      expect(findTechForFolder('telegram')?.key).toBe('telegram');

      // Mattermost
      expect(findTechForPackage('@mattermost/client')?.key).toBe('mattermost');
      expect(findTechForFolder('mattermost')?.key).toBe('mattermost');

      // Zulip
      expect(findTechForPackage('zulip')?.key).toBe('zulip');
      expect(findTechForFolder('zulip')?.key).toBe('zulip');

      // Discourse
      expect(findTechForPackage('discourse-js')?.key).toBe('discourse');
      expect(findTechForFolder('discourse')?.key).toBe('discourse');

      // Bluesky
      expect(findTechForPackage('@atproto/api')?.key).toBe('bluesky');
      expect(findTechForFolder('bluesky')?.key).toBe('bluesky');
      expect(findTechForFolder('atproto')?.key).toBe('bluesky');

      // FFmpeg
      expect(findTechForPackage('fluent-ffmpeg')?.key).toBe('ffmpeg');
      expect(findTechForPackage('@ffmpeg/ffmpeg')?.key).toBe('ffmpeg');
      expect(findTechForFolder('ffmpeg')?.key).toBe('ffmpeg');

      // OpenCV
      expect(findTechForPackage('opencv')?.key).toBe('opencv');
      expect(findTechForPackage('opencv4nodejs')?.key).toBe('opencv');
      expect(findTechForFolder('opencv')?.key).toBe('opencv');
      expect(findTechForFolder('cv')?.key).toBe('opencv');

      // WebRTC
      expect(findTechForPackage('wrtc')?.key).toBe('webrtc');
      expect(findTechForPackage('webrtc-adapter')?.key).toBe('webrtc');
      expect(findTechForFolder('webrtc')?.key).toBe('webrtc');

      // GStreamer
      expect(findTechForPackage('gstreamer')?.key).toBe('gstreamer');
      expect(findTechForFolder('gstreamer')?.key).toBe('gstreamer');

      // Sharp
      expect(findTechForPackage('sharp')?.key).toBe('sharp');
      expect(findTechForFolder('sharp')?.key).toBe('sharp');

      // OBS Studio
      expect(findTechForPackage('obs-websocket-js')?.key).toBe('obsstudio');
      expect(findTechForFolder('obs')?.key).toBe('obsstudio');
      expect(findTechForFolder('obs-studio')?.key).toBe('obsstudio');

      // Mapbox
      expect(findTechForPackage('mapbox-gl')?.key).toBe('mapbox');
      expect(findTechForPackage('@mapbox/mapbox-sdk')?.key).toBe('mapbox');
      expect(findTechForFolder('mapbox')?.key).toBe('mapbox');

      // Leaflet
      expect(findTechForPackage('leaflet')?.key).toBe('leaflet');
      expect(findTechForPackage('react-leaflet')?.key).toBe('leaflet');
      expect(findTechForFolder('leaflet')?.key).toBe('leaflet');

      // OpenLayers
      expect(findTechForPackage('ol')?.key).toBe('openlayers');
      expect(findTechForPackage('openlayers')?.key).toBe('openlayers');
      expect(findTechForFolder('openlayers')?.key).toBe('openlayers');
      expect(findTechForFolder('ol')?.key).toBe('openlayers');

      // MapLibre
      expect(findTechForPackage('maplibre-gl')?.key).toBe('maplibre');
      expect(findTechForFolder('maplibre')?.key).toBe('maplibre');

      // Cesium
      expect(findTechForPackage('cesium')?.key).toBe('cesium');
      expect(findTechForPackage('resium')?.key).toBe('cesium');
      expect(findTechForFolder('cesium')?.key).toBe('cesium');

      // OpenStreetMap
      expect(findTechForPackage('osm')?.key).toBe('openstreetmap');
      expect(findTechForPackage('osm-auth')?.key).toBe('openstreetmap');
      expect(findTechForFolder('osm')?.key).toBe('openstreetmap');
      expect(findTechForFolder('openstreetmap')?.key).toBe('openstreetmap');

      // Chart.js
      expect(findTechForPackage('chart.js')?.key).toBe('chartjs');
      expect(findTechForPackage('react-chartjs-2')?.key).toBe('chartjs');
      expect(findTechForFolder('chartjs')?.key).toBe('chartjs');

      // Plotly
      expect(findTechForPackage('plotly.js')?.key).toBe('plotly');
      expect(findTechForPackage('react-plotly.js')?.key).toBe('plotly');
      expect(findTechForFolder('plotly')?.key).toBe('plotly');

      // Vega
      expect(findTechForPackage('vega')?.key).toBe('vega');
      expect(findTechForPackage('vega-lite')?.key).toBe('vega');
      expect(findTechForFolder('vega')?.key).toBe('vega');

      // Apache Superset
      expect(findTechForPackage('apache-superset')?.key).toBe('superset');
      expect(findTechForFolder('superset')?.key).toBe('superset');

      // Looker
      expect(findTechForFile('manifest.lkml')?.key).toBe('looker');
      expect(findTechForFile('sales.model.lkml')?.key).toBe('looker');
      expect(findTechForPackage('@looker/sdk')?.key).toBe('looker');
      expect(findTechForFolder('looker')?.key).toBe('looker');

      // Redash
      expect(findTechForPackage('redash')?.key).toBe('redash');
      expect(findTechForFolder('redash')?.key).toBe('redash');

      // New Relic
      expect(findTechForFile('newrelic.js')?.key).toBe('newrelic');
      expect(findTechForPackage('newrelic')?.key).toBe('newrelic');
      expect(findTechForFolder('newrelic')?.key).toBe('newrelic');

      // Dynatrace
      expect(findTechForPackage('@dynatrace/oneagent')?.key).toBe('dynatrace');
      expect(findTechForFolder('dynatrace')?.key).toBe('dynatrace');

      // PagerDuty
      expect(findTechForPackage('@pagerduty/pdjs')?.key).toBe('pagerduty');
      expect(findTechForFolder('pagerduty')?.key).toBe('pagerduty');

      // Opsgenie
      expect(findTechForPackage('opsgenie-sdk')?.key).toBe('opsgenie');
      expect(findTechForFolder('opsgenie')?.key).toBe('opsgenie');

      // Uptime Kuma
      expect(findTechForPackage('uptime-kuma-api')?.key).toBe('uptimekuma');
      expect(findTechForFolder('uptimekuma')?.key).toBe('uptimekuma');
      expect(findTechForFolder('uptime-kuma')?.key).toBe('uptimekuma');

      // Better Stack
      expect(findTechForPackage('@logtail/node')?.key).toBe('betterstack');
      expect(findTechForFolder('betterstack')?.key).toBe('betterstack');

      // Stylelint
      expect(findTechForFile('.stylelintrc')?.key).toBe('stylelint');
      expect(findTechForFile('stylelint.config.js')?.key).toBe('stylelint');
      expect(findTechForPackage('stylelint')?.key).toBe('stylelint');
      expect(findTechForFolder('stylelint')?.key).toBe('stylelint');

      // EditorConfig
      expect(findTechForFile('.editorconfig')?.key).toBe('editorconfig');
      expect(findTechForPackage('editorconfig')?.key).toBe('editorconfig');
      expect(findTechForFolder('editorconfig')?.key).toBe('editorconfig');

      // Commitlint
      expect(findTechForFile('commitlint.config.js')?.key).toBe('commitlint');
      expect(findTechForFile('.commitlintrc.json')?.key).toBe('commitlint');
      expect(findTechForPackage('@commitlint/cli')?.key).toBe('commitlint');
      expect(findTechForFolder('commitlint')?.key).toBe('commitlint');

      // Ruff
      expect(findTechForFile('ruff.toml')?.key).toBe('ruff');
      expect(findTechForFile('.ruff.toml')?.key).toBe('ruff');
      expect(findTechForPackage('ruff')?.key).toBe('ruff');
      expect(findTechForFolder('ruff')?.key).toBe('ruff');

      // RuboCop
      expect(findTechForFile('.rubocop.yml')?.key).toBe('rubocop');
      expect(findTechForFile('.rubocop_todo.yml')?.key).toBe('rubocop');
      expect(findTechForPackage('rubocop')?.key).toBe('rubocop');
      expect(findTechForFolder('rubocop')?.key).toBe('rubocop');

      // Black
      expect(findTechForFile('.black')?.key).toBe('black');
      expect(findTechForPackage('black')?.key).toBe('black');
      expect(findTechForFolder('black')?.key).toBe('black');

      // SonarQube
      expect(findTechForFile('sonar-project.properties')?.key).toBe('sonar');
      expect(findTechForPackage('sonar-scanner')?.key).toBe('sonar');
      expect(findTechForFolder('.sonar')?.key).toBe('sonar');

      // Dependabot
      expect(findTechForFile('dependabot.yml')?.key).toBe('dependabot');
      expect(findTechForPackage('dependabot')?.key).toBe('dependabot');
      expect(findTechForFolder('dependabot')?.key).toBe('dependabot');

      // Renovate
      expect(findTechForFile('renovate.json')?.key).toBe('renovate');
      expect(findTechForFile('.renovaterc')?.key).toBe('renovate');
      expect(findTechForPackage('renovate')?.key).toBe('renovate');
      expect(findTechForFolder('renovate')?.key).toBe('renovate');

      // Trivy
      expect(findTechForFile('trivy.yaml')?.key).toBe('trivy');
      expect(findTechForPackage('trivy')?.key).toBe('trivy');
      expect(findTechForFolder('trivy')?.key).toBe('trivy');

      // OWASP
      expect(findTechForFile('dependency-check.xml')?.key).toBe('owasp');
      expect(findTechForPackage('dependency-check')?.key).toBe('owasp');
      expect(findTechForFolder('owasp')?.key).toBe('owasp');

      // Checkmarx
      expect(findTechForFile('cx.config')?.key).toBe('checkmarx');
      expect(findTechForPackage('@checkmarx/cx-cli')?.key).toBe('checkmarx');
      expect(findTechForFolder('.checkmarx')?.key).toBe('checkmarx');

      // Gradle
      expect(findTechForFile('build.gradle')?.key).toBe('gradle');
      expect(findTechForFile('build.gradle.kts')?.key).toBe('gradle');
      expect(findTechForFile('settings.gradle')?.key).toBe('gradle');
      expect(findTechForPackage('gradle')?.key).toBe('gradle');
      expect(findTechForFolder('gradle')?.key).toBe('gradle');

      // Xcode
      expect(findTechForFile('project.pbxproj')?.key).toBe('xcode');
      expect(findTechForFile('App.xcodeproj')?.key).toBe('xcode');
      expect(findTechForFile('Workspace.xcworkspace')?.key).toBe('xcode');
      expect(findTechForFolder('xcode')?.key).toBe('xcode');

      // Fastlane
      expect(findTechForFile('Fastfile')?.key).toBe('fastlane');
      expect(findTechForFile('Appfile')?.key).toBe('fastlane');
      expect(findTechForPackage('fastlane')?.key).toBe('fastlane');
      expect(findTechForFolder('fastlane')?.key).toBe('fastlane');

      // CocoaPods
      expect(findTechForFile('Podfile')?.key).toBe('cocoapods');
      expect(findTechForFile('MyLibrary.podspec')?.key).toBe('cocoapods');
      expect(findTechForPackage('cocoapods')?.key).toBe('cocoapods');
      expect(findTechForFolder('Pods')?.key).toBe('cocoapods');

      // Bitrise
      expect(findTechForFile('bitrise.yml')?.key).toBe('bitrise');
      expect(findTechForPackage('bitrise')?.key).toBe('bitrise');
      expect(findTechForFolder('bitrise')?.key).toBe('bitrise');

      // Codemagic
      expect(findTechForFile('codemagic.yaml')?.key).toBe('codemagic');
      expect(findTechForPackage('codemagic-cli')?.key).toBe('codemagic');
      expect(findTechForFolder('codemagic')?.key).toBe('codemagic');

      // Bootstrap
      expect(findTechForFile('bootstrap.min.css')?.key).toBe('bootstrap');
      expect(findTechForPackage('bootstrap')?.key).toBe('bootstrap');
      expect(findTechForPackage('react-bootstrap')?.key).toBe('bootstrap');
      expect(findTechForFolder('bootstrap')?.key).toBe('bootstrap');

      // Bulma
      expect(findTechForFile('bulma.sass')?.key).toBe('bulma');
      expect(findTechForPackage('bulma')?.key).toBe('bulma');
      expect(findTechForFolder('bulma')?.key).toBe('bulma');

      // daisyUI
      expect(findTechForPackage('daisyui')?.key).toBe('daisyui');
      expect(findTechForFolder('daisyui')?.key).toBe('daisyui');

      // Mantine
      expect(findTechForPackage('@mantine/core')?.key).toBe('mantine');
      expect(findTechForPackage('@mantine/hooks')?.key).toBe('mantine');
      expect(findTechForFolder('mantine')?.key).toBe('mantine');

      // Vuetify
      expect(findTechForPackage('vuetify')?.key).toBe('vuetify');
      expect(findTechForFolder('vuetify')?.key).toBe('vuetify');

      // Quasar
      expect(findTechForFile('quasar.config.js')?.key).toBe('quasar');
      expect(findTechForPackage('quasar')?.key).toBe('quasar');
      expect(findTechForFolder('quasar')?.key).toBe('quasar');
    });

    it('detects SvelteKit and Nuxt convention files based on project dependencies', () => {
      const svelteContext = { dependencies: new Set(['@sveltejs/kit']) };
      expect(findTechForFile('+page.svelte', svelteContext)?.key).toBe('svelte');
      expect(findTechForFile('+layout.ts', svelteContext)?.key).toBe('svelte');

      const nuxtContext = { dependencies: new Set(['nuxt']) };
      expect(findTechForFile('app.vue', nuxtContext)?.key).toBe('nuxt');
    });

    it('returns undefined for generic unmatched files', () => {
      expect(findTechForFile('random-notes.xyz')).toBeUndefined();
    });
  });

  describe('findTechForFolder', () => {
    it('matches folder names', () => {
      expect(findTechForFolder('prisma')?.key).toBe('prisma');
      expect(findTechForFolder('src/styles')?.key).toBe('css');
      expect(findTechForFolder('.github')?.key).toBe('github');
      expect(findTechForFolder('.storybook')?.key).toBe('storybook');
      expect(findTechForFolder('supabase')?.key).toBe('supabase');
      expect(findTechForFolder('src-tauri')?.key).toBe('tauri');
      expect(findTechForFolder('public/fonts')?.key).toBe('font');
    });

    it('infers technology from contained file extensions', () => {
      expect(findTechForFolder('src/views', ['Home.vue'])?.key).toBe('vue');
      expect(findTechForFolder('src/widgets', ['Counter.svelte'])?.key).toBe('svelte');
      expect(findTechForFolder('src/components', ['Button.tsx'])?.key).toBe('react');
    });
  });

  describe('getTechByKey', () => {
    it('retrieves tech by exact key', () => {
      expect(getTechByKey('docker')?.label).toBe('Docker');
      expect(getTechByKey('tailwind')?.label).toBe('Tailwind CSS');
      expect(getTechByKey('unknown-key')).toBeUndefined();
    });
  });

  describe('iconRegistry', () => {
    it('has all 50+ technology components registered and callable', () => {
      const keysToTest = [
        'tailwind',
        'vite',
        'vitest',
        'vue',
        'svelte',
        'docker',
        'prisma',
        'graphql',
        'rust',
        'python',
        'go',
        'bun',
        'deno',
        'playwright',
        'cypress',
        'turborepo',
        'redux',
        'tanstack',
      ];

      for (const key of keysToTest) {
        const IconComponent = iconRegistry[key];
        expect(IconComponent).toBeDefined();
        expect(typeof IconComponent).toBe('function');
      }
    });
  });
});
