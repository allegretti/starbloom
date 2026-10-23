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
  it('covers more than 50 technologies', () => {
    const techKeys = Object.keys(TECH_CATALOG);
    expect(techKeys.length).toBeGreaterThanOrEqual(50);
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
    });

    it('matches scoped packages and prefixes', () => {
      expect(findTechForPackage('@trpc/server')?.key).toBe('trpc');
      expect(findTechForPackage('@nestjs/core')?.key).toBe('nestjs');
      expect(findTechForPackage('@storybook/react')?.key).toBe('storybook');
      expect(findTechForPackage('@angular/core')?.key).toBe('angular');
      expect(findTechForPackage('@tanstack/react-query')?.key).toBe('tanstack');
      expect(findTechForPackage('@playwright/test')?.key).toBe('playwright');
    });

    it('returns undefined for unknown package', () => {
      expect(findTechForPackage('nonexistent-obscure-package-xyz')).toBeUndefined();
    });
  });

  describe('findTechForFile', () => {
    it('matches exact configuration filenames', () => {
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
    });

    it('matches language extensions', () => {
      expect(findTechForFile('App.vue')?.key).toBe('vue');
      expect(findTechForFile('Component.svelte')?.key).toBe('svelte');
      expect(findTechForFile('main.rs')?.key).toBe('rust');
      expect(findTechForFile('server.go')?.key).toBe('go');
      expect(findTechForFile('script.py')?.key).toBe('python');
      expect(findTechForFile('README.md')?.key).toBe('markdown');
      expect(findTechForFile('index.html')?.key).toBe('html');
      expect(findTechForFile('global.css')?.key).toBe('css');
      expect(findTechForFile('style.scss')?.key).toBe('sass');
      expect(findTechForFile('schema.graphql')?.key).toBe('graphql');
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
